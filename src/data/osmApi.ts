import type { Bundle, OsmElement } from '../contracts';
import { asDataError, checkAbort, DataError } from './errors';
import { matchesFeatures, normalizeOsm } from './overpass';

/**
 * Fallback for when Overpass is down or overloaded: the main OpenStreetMap API's /map call
 * returns every node, way and relation in a small bbox as XML. We rebuild way geometry from the
 * nodes, convert to the Overpass `out geom` JSON shape and reuse the same normaliser and feature
 * filter, so the output is identical in format. The API sends no CORS header, so in the browser it
 * goes through the dev-server proxy at /osmapi (see vite.config.ts). It caps a request at 50,000
 * nodes, so callers should use a modest radius (~500 m).
 */
// The OSM API answers browsers on other websites (it sends Access-Control-Allow-Origin), so the published game calls it
// directly; the /osmapi proxy only exists on the development server (and keeps the tests unchanged).
let endpoint = import.meta.env.DEV ? '/osmapi/api/0.6/map' : 'https://api.openstreetmap.org/api/0.6/map';

export function configureOsmApi(url: string): void {
  endpoint = url;
}

export async function fetchOsmFromApi(bbox: Bundle['bbox'], signal?: AbortSignal): Promise<OsmElement[]> {
  checkAbort(signal);
  const box = [bbox.west, bbox.south, bbox.east, bbox.north].map((v) => v.toFixed(6)).join(',');
  try {
    const timeout = AbortSignal.timeout(30000);
    const response = await fetch(`${endpoint}?bbox=${box}`, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    if (response.status === 400) throw new DataError('EMPTY_AREA', 'This area is too dense to load in one go. Try a nearby address or a demo town.');
    if (response.status === 429 || response.status === 509) throw new DataError('RATE_LIMITED', 'The map service is busy. Please try again shortly or use a demo town.');
    if (!response.ok) throw new Error(`OSM API returned HTTP ${response.status}.`);
    const xml = await response.text();
    checkAbort(signal);
    return xmlToElements(xml);
  } catch (error) {
    throw asDataError(error, 'Could not load the streets and buildings. The free map service may be busy: try again in a minute, or play one of the saved towns below.', signal);
  }
}

/** OSM XML → Overpass-style JSON (`out geom`) → normalised, filtered elements. */
export function xmlToElements(xml: string): OsmElement[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Invalid OpenStreetMap XML.');
  const root = doc.documentElement;
  const children = (el: Element, name: string) => Array.from(el.children).filter((c) => c.tagName === name);
  const tagsOf = (el: Element) => {
    const tags: Record<string, string> = {};
    for (const t of children(el, 'tag')) {
      const k = t.getAttribute('k');
      const v = t.getAttribute('v');
      if (k && v !== null) tags[k] = v;
    }
    return tags;
  };

  const nodes = new Map<number, { lat: number; lon: number }>();
  const wayGeometry = new Map<number, { lat: number; lon: number }[]>();
  const raw: Record<string, unknown>[] = [];

  for (const n of children(root, 'node')) {
    const id = Number(n.getAttribute('id'));
    const lat = Number(n.getAttribute('lat'));
    const lon = Number(n.getAttribute('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    nodes.set(id, { lat, lon });
    const tags = tagsOf(n);
    if (Object.keys(tags).length) raw.push({ type: 'node', id, lat, lon, tags });
  }

  for (const w of children(root, 'way')) {
    const id = Number(w.getAttribute('id'));
    const refs: number[] = [];
    const geometry: { lat: number; lon: number }[] = [];
    for (const nd of children(w, 'nd')) {
      const ref = Number(nd.getAttribute('ref'));
      const p = nodes.get(ref);
      if (!p) continue;
      refs.push(ref);
      geometry.push(p);
    }
    if (refs.length < 2) continue;
    wayGeometry.set(id, geometry);
    raw.push({ type: 'way', id, nodes: refs, geometry, tags: tagsOf(w) });
  }

  for (const r of children(root, 'relation')) {
    const tags = tagsOf(r);
    if (tags.natural !== 'water') continue;
    const members = children(r, 'member').map((m) => {
      const type = m.getAttribute('type');
      const ref = Number(m.getAttribute('ref'));
      const geometry = type === 'way' ? wayGeometry.get(ref) : undefined;
      return { type, ref, role: m.getAttribute('role') ?? '', ...(geometry ? { geometry } : {}) };
    });
    raw.push({ type: 'relation', id: Number(r.getAttribute('id')), tags, members });
  }

  return normalizeOsm({ elements: raw }).filter((e) => matchesFeatures(e.type, e.tags ?? {}));
}
