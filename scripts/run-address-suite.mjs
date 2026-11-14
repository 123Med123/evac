// Node 20+. Supply an actual project email or contact URL before using the public service.
import fs from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { setTimeout as pause } from 'node:timers/promises';
const contact = process.env.EVAC_CONTACT?.trim();
if (!contact || !(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) || /^https:\/\/[^\s]+$/.test(contact))) {
  process.stderr.write('Set EVAC_CONTACT to a reachable project email address or HTTPS contact page.\n');
  process.exit(2);
}
const agent = `EvacAddressCheck/1.0 (contact: ${contact})`;
const geocode = process.env.EVAC_GEOCODER ?? 'https://nominatim.openstreetmap.org/search';
const mapEndpoint = process.env.EVAC_OSM_MAP ?? 'https://api.openstreetmap.org/api/0.6/map';
const cacheURL = new URL('.address-cache/', import.meta.url);
await fs.mkdir(cacheURL, { recursive: true });
let lastRequest = -Infinity;
let stop;
async function request(url, key) {
  const file = new URL(key + '.json', cacheURL);
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch {}
  await pause(Math.max(0, 1100 - (performance.now() - lastRequest)));
  lastRequest = performance.now();
  try {
    const headers = { 'User-Agent': agent };
    if (contact.startsWith('https://')) headers.Referer = contact;
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(25_000) });
    const result = { status: res.status, body: res.ok ? await res.text() : '' };
    if (res.status === 403 || res.status === 429) stop = `Provider returned HTTP ${res.status}. No further live requests sent.`;
    if (res.ok) await fs.writeFile(file, JSON.stringify(result));
    return result;
  } catch (error) {
    return { status: '', body: '', error: error.name === 'TimeoutError' ? 'Timeout' : 'Network error' };
  }
}
function bounds(lat, lon) {
  const y = 250 / 111320;
  const x = y / Math.cos(lat * Math.PI / 180);
  return [lon - x, lat - y, lon + x, lat + y].map(n => n.toFixed(7)).join(',');
}
function features(xml) {
  let roads = 0, buildings = 0;
  for (const element of xml.matchAll(/<(way|relation)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const tags = element[2];
    if (element[1] === 'way' && /<tag\b[^>]*\bk=["']highway["']/.test(tags)) roads++;
    if (/<tag\b[^>]*\bk=["']building["']/.test(tags)) buildings++;
  }
  return { roads, buildings };
}
const rows = JSON.parse(await fs.readFile(new URL('address-suite.json', import.meta.url), 'utf8'));
const cols = ['country','city','style','query','found','postcode','matched','lat','lon','geocode_http','map_http','roads','buildings','elapsed_ms','reason'];
const csv = value => `"${String(value ?? '').replaceAll('"','""')}"`;
const output = new URL('../address-suite-results.csv', import.meta.url);
await fs.writeFile(output, cols.join(',') + '\n');
let found = 0, measured = 0;
for (const [index, sample] of rows.entries()) {
  const started = performance.now();
  const result = { ...sample, found: 'unknown' };
  if (stop) result.reason = 'Not run: ' + stop;
  else {
    const url = new URL(geocode);
    for (const [k,v] of Object.entries({q:sample.query,format:'jsonv2',limit:'1',addressdetails:'1',countrycodes:sample.country.toLowerCase()})) url.searchParams.set(k,v);
    const g = await request(url, 'geo-' + index);
    result.geocode_http = g.status;
    let match;
    if (g.status === 200) {
      try { const list = JSON.parse(g.body); if (!Array.isArray(list)) throw Error(); match=list[0]; } catch { result.reason='Invalid geocoder response'; }
    } else result.reason = g.error ?? 'Geocoder HTTP ' + g.status;
    if (!result.reason) {
      result.found = match ? 'yes' : 'no';
      if (!match) result.reason = 'No geocoder match';
      else {
        result.lat = Number(match.lat); result.lon = Number(match.lon);
        result.matched = match.display_name;
        result.postcode = match.address?.postcode;
        if (!Number.isFinite(result.lat)||!Number.isFinite(result.lon)||Math.abs(result.lat)>89.99||Math.abs(result.lon)>180) result.reason='Invalid coordinates';
        else {
          found++;
          const osm = new URL(mapEndpoint);
          osm.searchParams.set('bbox', bounds(result.lat,result.lon));
          const map = await request(osm,'map-'+index);
          result.map_http = map.status;
          if (map.status === 200 && /<osm\b/.test(map.body)) {
            Object.assign(result, features(map.body)); measured++;
            result.reason = result.roads === 0 ? 'No mapped roads' : result.buildings < 10 ? 'Sparse buildings' : 'OK';
          } else result.reason = map.error ?? (map.status === 200 ? 'Invalid OSM response' : 'Map HTTP ' + map.status);
        }
      }
    }
  }
  result.elapsed_ms = Math.round(performance.now() - started);
  await fs.appendFile(output, cols.map(k => csv(result[k])).join(',') + '\n');
  process.stdout.write(`[${index+1}/${rows.length}] ${sample.city}: ${result.reason}\n`);
}
process.stdout.write(`${found} geocoded, ${measured} map extracts.\n`);
