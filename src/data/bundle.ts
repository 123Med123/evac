import type { Bundle, DemoTown, ElevationGrid, LatLon, OsmElement } from "../contracts";
import type { Place } from "./geocode";
import { asDataError, checkAbort, DataError } from "./errors";
import { fetchOsm } from "./overpass";
import { fetchElevation, flatElevation, type DecodePng } from "./terrain";

type Bounds = Bundle["bbox"];
type Step = "osm" | "elevation" | "done";
interface BundleOptions {
  decode: DecodePng;
  radiusM?: number;
  signal?: AbortSignal;
  onProgress?: (step: Step) => void;
}

const EARTH_RADIUS_M = 6371008.8;
const MAX_MERCATOR_LAT = 85.0511287798066;
export const ATTRIBUTION = "© OpenStreetMap contributors · Elevation: Mapzen Terrain Tiles (AWS Open Data)";

export function bboxAround(center: LatLon, radiusM = 650): Bounds {
  if (!Number.isFinite(center.lat) || !Number.isFinite(center.lon) ||
      Math.abs(center.lat) >= MAX_MERCATOR_LAT || Math.abs(center.lon) > 180 ||
      !Number.isFinite(radiusM) || radiusM <= 0) {
    throw new DataError("EMPTY_AREA", "That location or map size is outside the supported map area. Try a demo town.");
  }
  const latDelta = radiusM / EARTH_RADIUS_M * (180 / Math.PI);
  // Overpass expects a west < east bbox. At the date line, clip the neighbourhood.
  const lonDelta = latDelta / Math.cos(center.lat * Math.PI / 180);
  return {
    south: Math.max(-MAX_MERCATOR_LAT, center.lat - latDelta),
    west: Math.max(-180, center.lon - lonDelta),
    north: Math.min(MAX_MERCATOR_LAT, center.lat + latDelta),
    east: Math.min(180, center.lon + lonDelta),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isBounds(value: unknown): value is Bounds {
  if (!isRecord(value)) return false;
  const { south, west, north, east } = value;
  return finite(south) && finite(west) && finite(north) && finite(east) &&
    south >= -90 && north <= 90 && west >= -180 && east <= 180 && south < north && west < east;
}

function isPoint(value: unknown): value is LatLon {
  return isRecord(value) && finite(value.lat) && finite(value.lon) && Math.abs(value.lat) <= 90 && Math.abs(value.lon) <= 180;
}

function isId(value: unknown): boolean {
  return finite(value) && Number.isSafeInteger(value) && value > 0;
}

function validGeometry(value: unknown): boolean {
  return Array.isArray(value) && value.length >= 2 && value.every(isPoint);
}

export function validateBundle(bundle: unknown): string[] {
  if (!isRecord(bundle)) return ["Bundle is missing."];
  const errors: string[] = [];
  const bounds = bundle.bbox;
  const center = bundle.center;

  if (bundle.version !== 1) errors.push("Unsupported bundle version.");
  if (typeof bundle.name !== "string" || !bundle.name.trim() || typeof bundle.address !== "string" || !bundle.address.trim()) {
    errors.push("A place name and address are required.");
  }
  if (!isBounds(bounds) || !isPoint(center) ||
      center.lat < bounds.south || center.lat > bounds.north ||
      center.lon < bounds.west || center.lon > bounds.east) {
    errors.push("The map bounds or centre are invalid.");
  }

  const osm = bundle.osm;
  let roads = 0;
  let buildings = 0;
  let badElement = false;
  if (!Array.isArray(osm)) {
    errors.push("Street and building data is missing.");
  } else {
    for (const item of osm) {
      if (!isRecord(item) || !isId(item.id) ||
          !["node","way","relation"].some((type) => type === item.type)) {
        badElement = true;
        continue;
      }
      if (item.type === "node" && !isPoint(item)) badElement = true;
      if (item.type === "relation" && item.members !== undefined &&
          (!Array.isArray(item.members) || item.members.some((member) =>
            !isRecord(member) || !isId(member.ref) || !["node","way","relation"].some((type) => type === member.type) ||
            typeof member.role !== "string" || (member.geometry !== undefined && !validGeometry(member.geometry))))) {
        badElement = true;
      }
      if (item.type !== "way") continue;
      if (!Array.isArray(item.nodes) || !item.nodes.every(isId) ||
          !Array.isArray(item.geometry) || !validGeometry(item.geometry) || item.nodes.length !== item.geometry.length) {
        badElement = true;
        continue;
      }
      if (isRecord(item.tags)) {
        if (typeof item.tags.highway === "string" && item.tags.highway) roads++;
        if (typeof item.tags.building === "string" && item.tags.building) buildings++;
      }
    }
    if (badElement) errors.push("An OpenStreetMap element has invalid coordinates or geometry.");
  }
  if (roads < 30) errors.push("At least 30 mapped road ways are required.");
  if (!buildings) errors.push("At least one mapped building is required.");

  const elevation = bundle.elevation;
  const source = bundle.source;
  if (!isRecord(elevation) || !isBounds(elevation) || !("cols" in elevation) || !("rows" in elevation) || !("data" in elevation) ||
      elevation.cols !== 128 || elevation.rows !== 128 || !Array.isArray(elevation.data) ||
      elevation.data.length !== 128 ** 2 ||
      !Array.from(elevation.data).every((value: unknown) => finite(value) && value >= -100 && value <= 9000 &&
        Math.abs(value * 10 - Math.round(value * 10)) < 1e-8 &&
        (!isRecord(source) || source.elevation !== "flat" || value === 0)) ||
      (isBounds(bounds) && (
        elevation.south !== bounds.south || elevation.west !== bounds.west ||
        elevation.north !== bounds.north || elevation.east !== bounds.east
      ))) {
    errors.push("Elevation must be a finite 128×128 grid for the same map bounds, rounded to 0.1 m, or all zeros for flat terrain.");
  }

  if (!isRecord(source) || source.attribution !== ATTRIBUTION ||
      (source.elevation !== "terrarium" && source.elevation !== "flat") ||
      typeof source.fetchedAt !== "string" || !Number.isFinite(Date.parse(source.fetchedAt))) {
    errors.push("The map sources or fetch date are invalid.");
  }
  return errors;
}

export function assembleBundle(
  place: Place,
  bbox: Bounds,
  osm: OsmElement[],
  elevation: ElevationGrid,
  source: Bundle["source"]["elevation"],
): Bundle {
  const bundle: Bundle = {
    version: 1,
    ...(place.countryCode ? { country: place.countryCode } : {}),
    name: place.name,
    address: place.label,
    center: place.center,
    bbox,
    osm,
    elevation,
    source: { attribution: ATTRIBUTION, elevation: source, fetchedAt: new Date().toISOString() },
  };
  const errors = validateBundle(bundle);
  if (errors.includes("At least 30 mapped road ways are required.")) {
    throw new DataError("EMPTY_AREA", "This area doesn't have enough mapped streets yet. Try a demo town.");
  }
  if (errors.includes("At least one mapped building is required.")) {
    throw new DataError("EMPTY_AREA", "This area doesn't have enough mapped buildings yet. Try a demo town.");
  }
  if (errors.length) throw new DataError("NETWORK", "The map data is incomplete. Try again or use a demo town.", { cause: errors });
  return bundle;
}

export async function fetchBundle(place: Place, options: BundleOptions): Promise<Bundle> {
  const { decode, radiusM, signal, onProgress } = options;
  checkAbort(signal);
  const bbox = bboxAround(place.center, radiusM);
  const pending = new AbortController();
  const childSignal = signal ? AbortSignal.any([signal, pending.signal]) : pending.signal;
  try {
    onProgress?.("osm");
    onProgress?.("elevation");
    const osmTask = fetchOsm(bbox, childSignal);
    const heightTask = fetchElevation(bbox, decode, childSignal)
      .then((grid) => ({ grid, source: "terrarium" as const }))
      .catch((error: unknown) => {
        if (childSignal.aborted) throw error;
        return { grid: flatElevation(bbox), source: "flat" as const };
      });
    const [osm, height] = await Promise.all([osmTask, heightTask]);
    checkAbort(signal);
    const bundle = assembleBundle(place, bbox, osm, height.grid, height.source);
    onProgress?.("done");
    return bundle;
  } catch (error) {
    throw asDataError(error, "Could not build the neighbourhood map. Try again or use a demo town.", signal);
  } finally {
    pending.abort();
  }
}

export async function loadDemo(town: DemoTown, signal?: AbortSignal): Promise<Bundle> {
  checkAbort(signal);
  try {
    const response = await fetch(town.file, { signal });
    if (!response.ok) throw new Error(`Demo file returned HTTP ${response.status}.`);
    const bundle: unknown = await response.json();
    checkAbort(signal);
    const errors = validateBundle(bundle);
    if (errors.length) throw new Error(errors.join(" "));
    return bundle as Bundle;
  } catch (error) {
    throw asDataError(error, "Couldn't load this demo town. Try another town or reload the page.", signal);
  }
}
