/**
 * Read a latitude and longitude out of whatever the player pastes: plain numbers ("17.385, 78.4867"),
 * degrees with hemisphere letters ("17.385 N 78.4867 E"), degrees-minutes-seconds, or a map link
 * (OpenStreetMap, Google Maps and similar). Returns null when the text is not a coordinate, so the same
 * search box can take both addresses and coordinates.
 */
export interface LatLonPair {
  lat: number;
  lon: number;
}

const ok = (lat: number, lon: number): LatLonPair | null =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;

/** One number with an optional hemisphere letter: 17.385, 17.385 N, 17° 23' 6" N. */
const DMS = /(\d{1,3}(?:\.\d+)?)\s*(?:°|d|deg)?\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:'|′|m|min)?\s*)?(?:(\d{1,2}(?:\.\d+)?)\s*(?:"|″|s|sec)?\s*)?([NSEW])\b/gi;

function fromHemispheres(text: string): LatLonPair | null {
  const found: { v: number; h: string }[] = [];
  let m: RegExpExecArray | null;
  DMS.lastIndex = 0;
  while ((m = DMS.exec(text))) {
    const v = Number(m[1]) + Number(m[2] ?? 0) / 60 + Number(m[3] ?? 0) / 3600;
    found.push({ v, h: m[4]!.toUpperCase() });
  }
  if (found.length !== 2) return null;
  const lat = found.find((f) => f.h === 'N' || f.h === 'S');
  const lon = found.find((f) => f.h === 'E' || f.h === 'W');
  if (!lat || !lon) return null;
  return ok(lat.h === 'S' ? -lat.v : lat.v, lon.h === 'W' ? -lon.v : lon.v);
}

export function parseCoordinates(input: string): LatLonPair | null {
  const text = input.trim();
  if (!text) return null;

  // Map links.
  const at = /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(text);
  if (at) return ok(Number(at[1]), Number(at[2]));
  const osm = /#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/.exec(text);
  if (osm) return ok(Number(osm[1]), Number(osm[2]));
  const mlat = /[?&]mlat=(-?\d+(?:\.\d+)?)/.exec(text);
  const mlon = /[?&]mlon=(-?\d+(?:\.\d+)?)/.exec(text);
  if (mlat && mlon) return ok(Number(mlat[1]), Number(mlon[1]));
  const q = /[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(text);
  if (q) return ok(Number(q[1]), Number(q[2]));

  // Hemisphere letters or degrees-minutes-seconds.
  if (/[NSEW]\b/i.test(text) && /\d/.test(text)) {
    const h = fromHemispheres(text);
    if (h) return h;
  }

  // Two plain decimal numbers (comma, semicolon, space or slash between them), nothing else.
  const plain = /^\(?\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*[,;/\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*\)?$/.exec(text);
  if (plain) return ok(Number(plain[1]), Number(plain[2]));
  return null;
}

/** "17.3850, 78.4867" */
export function formatCoordinates(c: LatLonPair): string {
  return `${c.lat.toFixed(4)}, ${c.lon.toFixed(4)}`;
}
