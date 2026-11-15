import type { Bundle, OsmElement } from '../contracts';
import { assembleBundle, bboxAround } from '../data/bundle';
import { asDataError, DataError } from '../data/errors';
import { configureGeocoder, geocode, type Place } from '../data/geocode';
import { formatCoordinates, parseCoordinates, type LatLonPair } from './coordinates';
import { fetchOsmFromApi } from '../data/osmApi';
import { fetchOsm } from '../data/overpass';
import { decodePngBrowser, fetchElevation, flatElevation } from '../data/terrain';

/**
 * Live address search (Friend B's pipeline): address → OpenStreetMap geocoder → streets and
 * buildings + real terrain tiles → Bundle. Streets come from the main OSM API (fast, via the dev
 * proxy) and fall back to Overpass. Browsers send the site's own Referer; no personal data is added
 * to requests. The baked demo towns remain the offline fallback.
 *
 * Robustness for real-world addresses (many places, notably in India, are written with flat or
 * building names, "near …" landmarks and pincodes that the geocoder cannot match exactly):
 *  - the query is retried in progressively simpler forms until the geocoder finds something;
 *  - if the area has too few mapped streets (water, fields) the radius is widened;
 *  - if it is too dense for one request the radius is narrowed.
 */
configureGeocoder({ endpoint: 'https://nominatim.openstreetmap.org/search' });

const RADIUS_M = 500;
const WIDE_M = 900;
const WIDER_M = 1500;
const NARROW_M = 300;

/** The query as typed, then simpler and simpler versions of it (most specific first). */
export function queryVariants(query: string): string[] {
  const clean = query
    .replace(/\b(near|opp\.?|opposite|behind|beside|next to|adjacent to|landmark:?)\s+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = clean.split(/\s*,\s*/).filter(Boolean);
  const out: string[] = [query.trim().replace(/\s+/g, ' ')];
  const push = (s: string) => {
    if (s && !out.some((o) => o.toLowerCase() === s.toLowerCase())) out.push(s);
  };
  push(clean);
  // Drop a leading unit/house/plot/flat/door part, then keep dropping the most specific part.
  const unit = /^(?:(?:flat|plot|house|door|no\.?|h\.?\s?no\.?|unit|shop|room|block|floor|apt|apartment|#)\s*[\w\-/]+|[\d\-/]+[a-z]?)$/i;
  let rest = parts.slice();
  while (rest.length > 1 && unit.test(rest[0]!)) rest = rest.slice(1);
  push(rest.join(', '));
  for (let i = 1; i < rest.length - 1 && i < 4; i++) push(rest.slice(i).join(', '));
  // Last resort: the last two parts (usually locality, city).
  if (parts.length > 2) push(parts.slice(-2).join(', '));
  return out.slice(0, 6);
}

async function geocodeLoose(query: string): Promise<Place> {
  let last: unknown;
  for (const q of queryVariants(query)) {
    try {
      return await geocode(q);
    } catch (e) {
      last = e;
      if (!(e instanceof DataError) || e.code !== 'NOT_FOUND') throw e;
    }
  }
  throw last instanceof Error ? last : new DataError('NOT_FOUND', "We couldn't find that place. Check the spelling or try another search.");
}

async function streets(bbox: Bundle['bbox']): Promise<OsmElement[]> {
  // The free public map service is sometimes slow or busy: try it twice, then the backup service.
  let first: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await fetchOsmFromApi(bbox);
    } catch (e) {
      first = e;
      // "Too dense" is a real answer, not an outage; "busy" will not clear in a second.
      if (e instanceof DataError && (e.code === 'EMPTY_AREA' || e.code === 'RATE_LIMITED')) break;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  if (first instanceof DataError && first.code === 'EMPTY_AREA') throw first;
  try {
    return await fetchOsm(bbox);
  } catch {
    throw first;
  }
}

async function build(place: Place, radius: number): Promise<Bundle> {
  const bbox = bboxAround(place.center, radius);
  const [osm, height] = await Promise.all([
    streets(bbox),
    fetchElevation(bbox, decodePngBrowser)
      .then((grid) => ({ grid, source: 'terrarium' as const }))
      .catch(() => ({ grid: flatElevation(bbox), source: 'flat' as const })),
  ]);
  return assembleBundle(place, bbox, osm, height.grid, height.source);
}

/** A name and country for a point on the map, if the geocoder can say (best effort: failure just means no name). */
async function describePoint(c: LatLonPair): Promise<{ name?: string; label?: string; countryCode?: string }> {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), 4000);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=${c.lat}&lon=${c.lon}`, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return {};
    const j = (await res.json()) as { name?: string; display_name?: string; address?: { country_code?: string } };
    return { name: j.name || j.display_name?.split(',')[0], label: j.display_name, countryCode: j.address?.country_code?.toUpperCase() };
  } catch {
    return {};
  } finally {
    window.clearTimeout(timer);
  }
}

/** Build the neighbourhood around exact coordinates (no address needed). */
export async function searchCoordinates(c: LatLonPair): Promise<Bundle> {
  const info = await describePoint(c);
  const here = formatCoordinates(c);
  const place: Place = {
    center: { lat: c.lat, lon: c.lon },
    label: info.label ?? here,
    name: info.name ? `${info.name} (${here})` : `Map point ${here}`,
    countryCode: info.countryCode,
  };
  return buildWithFallbacks(place);
}

export const searchAddress: ((query: string) => Promise<Bundle>) | null = async (query) => {
  // Coordinates (or a pasted map link) skip the address lookup entirely.
  const point = parseCoordinates(query);
  if (point) return searchCoordinates(point);
  return buildWithFallbacks(await geocodeLoose(query));
};

async function buildWithFallbacks(place: Place): Promise<Bundle> {
  try {
    try {
      return await build(place, RADIUS_M);
    } catch (e) {
      if (!(e instanceof DataError) || e.code !== 'EMPTY_AREA') throw e;
      // Too dense for one request → a tighter map; too sparse (water, fields) → progressively wider.
      if (/dense/i.test(e.message)) return await build(place, NARROW_M);
      try {
        return await build(place, WIDE_M);
      } catch (e2) {
        if (!(e2 instanceof DataError) || e2.code !== 'EMPTY_AREA') throw e2;
        return await build(place, WIDER_M);
      }
    }
  } catch (error) {
    throw asDataError(error, 'Could not build the neighbourhood map. Try again or use a demo town.');
  }
}
