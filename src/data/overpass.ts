import type { Bundle, LatLon, OsmElement } from "../contracts";
import { asDataError, checkAbort, DataError, wait } from "./errors";

type Bounds = Bundle["bbox"];
const PRIMARY = "https://overpass-api.de/api/interpreter";
const FALLBACK = "https://overpass.private.coffee/api/interpreter";
let endpoints = { primary: PRIMARY, fallback: FALLBACK };

export function configureOverpass(options: { primary: string; fallback?: string }): void {
  endpoints = {
    primary: new URL(options.primary).href,
    fallback: options.fallback === undefined ? FALLBACK : new URL(options.fallback).href,
  };
}

const TAGS = new Set([
  "building", "building:levels", "height", "highway", "name", "oneway", "bridge", "tunnel", "layer",
  "natural", "waterway", "water", "leisure", "landuse", "amenity", "addr:street", "addr:housenumber",
]);
const ROADS = "motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link";
const AMENITIES = "school|community_centre|hospital|townhall|place_of_worship|fire_station|library";

const roadKind = new RegExp("^(" + ROADS + ")$");
const amenityKind = new RegExp("^(" + AMENITIES + ")$");

export function matchesFeatures(type: OsmElement["type"], tags: Record<string, string>): boolean {
  if (type === "relation") return tags.natural === "water";
  if (amenityKind.test(tags.amenity ?? "")) return true;
  if (type === "node") return false;
  return Boolean(tags.building) || roadKind.test(tags.highway ?? "") ||
    tags.natural === "water" || /^(river|stream|canal|drain)$/.test(tags.waterway ?? "") ||
    tags.leisure === "park" || /^(grass|forest|meadow|recreation_ground)$/.test(tags.landuse ?? "");
}

export function buildQuery({ south, west, north, east }: Bounds): string {
  if (![south,west,north,east].every(Number.isFinite) || south >= north || south < -90 || north > 90 ||
      west < -180 || east > 180 || west >= east) {
    throw new RangeError("Overpass needs a valid neighbourhood bounding box.");
  }
  const bounds = `(${south},${west},${north},${east})`;
  return `[out:json][timeout:25];
(
  way["building"]${bounds};
  way["highway"~"^(${ROADS})$"]${bounds};
  way["natural"="water"]${bounds};
  relation["natural"="water"]${bounds};
  way["waterway"~"^(river|stream|canal|drain)$"]${bounds};
  way["leisure"="park"]${bounds};
  way["landuse"~"^(grass|forest|meadow|recreation_ground)$"]${bounds};
  node["amenity"~"^(${AMENITIES})$"]${bounds};
  way["amenity"~"^(${AMENITIES})$"]${bounds};
);
out geom;`;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function id(value: unknown): value is number {
  return finite(value) && Number.isSafeInteger(value) && value > 0;
}

function latLon(raw: unknown): LatLon | undefined {
  const value = record(raw);
  if (!value || !finite(value.lat) || !finite(value.lon) || Math.abs(value.lat)>90 || Math.abs(value.lon)>180) return;
  return { lat: Math.round(value.lat * 1e6) / 1e6, lon: Math.round(value.lon * 1e6) / 1e6 };
}

function geometry(raw: unknown): LatLon[] | undefined {
  if (!Array.isArray(raw) || !raw.length) return;
  const result: LatLon[] = [];
  for (const item of raw) {
    const point = latLon(item);
    if (!point) return;
    result.push(point);
  }
  return result;
}

function elementType(raw: unknown): OsmElement["type"] | undefined {
  return raw === "way" || raw === "node" || raw === "relation" ? raw : undefined;
}

function cleanTags(raw: unknown): Record<string, string> | undefined {
  const value = record(raw);
  if (!value) return;
  const tags: Record<string, string> = {};
  for (const [key,item] of Object.entries(value)) {
    if (TAGS.has(key) && typeof item === "string") tags[key]=item;
  }
  return Object.keys(tags).length ? tags : undefined;
}

export function normalizeOsm(raw: unknown): OsmElement[] {
  const result = record(raw);
  if (!result || !Array.isArray(result.elements)) throw new Error("Invalid OpenStreetMap response.");
  if (typeof result.remark === "string" && /runtime error|timed out|out of memory/i.test(result.remark)) {
    throw new Error(result.remark);
  }
  const elements: OsmElement[] = [];
  for (const rawElement of result.elements) {
    const value = record(rawElement);
    if (!value || !id(value.id)) continue;
    const type = elementType(value.type);
    if (!type) continue;
    const element: OsmElement = { type, id: value.id };
    const tags = cleanTags(value.tags);
    if (tags) element.tags = tags;
    if (type === "node") {
      const point = latLon(value);
      if (!point) continue;
      Object.assign(element, point);
    } else if (type === "way") {
      const points = geometry(value.geometry);
      if (!points || !Array.isArray(value.nodes) || !value.nodes.every(id) ||
          value.nodes.length !== points.length || points.length < 2) continue;
      element.geometry = points;
      element.nodes = value.nodes;
    } else if (Array.isArray(value.members)) {
      element.members = [];
      for (const rawMember of value.members) {
        const member = record(rawMember);
        if (!member || !id(member.ref)) continue;
        const memberType = elementType(member.type);
        if (!memberType) continue;
        const points = memberType === "way" ? geometry(member.geometry) : undefined;
        element.members.push({ type: memberType, ref: member.ref, role: typeof member.role === "string" ? member.role : "",
          ...(points ? { geometry: points } : {}) });
      }
    }
    elements.push(element);
  }
  return elements;
}

export async function fetchOsm(bbox: Bounds, signal?: AbortSignal): Promise<OsmElement[]> {
  checkAbort(signal);
  const query = buildQuery(bbox);
  const { primary, fallback } = endpoints;
  const request = (url: string) => {
    const timeout = AbortSignal.timeout(31000);
    return fetch(url, { method: "POST", body: new URLSearchParams({ data: query }), signal: signal ? AbortSignal.any([signal,timeout]) : timeout });
  };
  try {
    let response = await request(primary);
    if (response.status === 429 || response.status === 504) {
      await wait(5000, signal);
      response = await request(fallback);
    }
    if (response.status === 429) throw new DataError("RATE_LIMITED", "The map service is busy. Please try again shortly or use a demo town.");
    if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}.`);
    const data: unknown = await response.json();
    checkAbort(signal);
    return normalizeOsm(data);
  } catch (error) {
    throw asDataError(error, "Could not load the streets and buildings. The free map service may be busy: try again in a minute, or play one of the saved towns below.", signal);
  }
}
