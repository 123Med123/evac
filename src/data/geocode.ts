import type { LatLon } from "../contracts";
import { asDataError, checkAbort, DataError, wait } from "./errors";

export interface Place {
  center: LatLon;
  label: string;
  name: string;
  /** Upper-case ISO country code from the geocoder, if it gave one. */
  countryCode?: string;
}

export interface NominatimResult {
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: Record<string, string | undefined>;
}

interface GeocoderOptions {
  /** A Nominatim-compatible /search endpoint. */
  endpoint: string;
  /** Set by the Node entry point only. Browsers send the app's referrer. */
  userAgent?: string;
}

const MIN_INTERVAL = 1100;
const CACHE_SIZE = 30;
const cache = new Map<string, Place>();
let options: GeocoderOptions | undefined;
let nextAccess = 0;
let queue: Promise<unknown> = Promise.resolve();

export function configureGeocoder(config: GeocoderOptions): void {
  const endpoint = new URL(config.endpoint);
  if (endpoint.protocol !== "https:" && !(endpoint.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname))) {
    throw new Error("The geocoding endpoint must use HTTPS or run on localhost.");
  }
  options = { ...config, endpoint: endpoint.href };
}

export function formatPlaceName(result: NominatimResult): string {
  const address = result.address ?? {};
  const town = address.city || address.town || address.village || address.suburb;
  const stateCode = address["ISO3166-2-lvl4"]?.match(/^[A-Z]{2}-(.+)$/)?.[1];
  if (!town) return result.display_name?.split(",")[0]?.trim() || address.country || "Selected area";
  return [town, stateCode || address.country].filter(Boolean).join(", ");
}

function isResult(value: unknown): value is NominatimResult & { lat: string; lon: string; display_name: string } {
  if (!value || typeof value !== "object") return false;
  return "lat" in value && typeof value.lat === "string" &&
    "lon" in value && typeof value.lon === "string" &&
    "display_name" in value && typeof value.display_name === "string";
}

function withAbort<T>(task: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return task;
  checkAbort(signal);
  return new Promise((resolve,reject) => {
    function cancelled(): void {
      reject(new DataError("ABORTED", "The map request was cancelled.", { cause: signal?.reason }));
    }
    signal.addEventListener("abort", cancelled, { once: true });
    void task.then(resolve,reject).finally(() => signal.removeEventListener("abort", cancelled));
  });
}

export async function geocode(query: string, signal?: AbortSignal): Promise<Place> {
  checkAbort(signal);
  const normalized = query.trim().replace(/\s+/g, " ");
  if (!normalized) throw new DataError("NOT_FOUND", "Enter a place or address to look up.");
  const config = options;
  if (!config) {
    throw new DataError("NETWORK", "Live search needs a geocoding provider. Try one of the offline demo towns.");
  }
  const key = config.endpoint + "\n" + normalized.toLowerCase();
  const task = queue.then(async () => {
    checkAbort(signal);
    const existing = cache.get(key);
    if (existing) return { ...existing, center: { ...existing.center } };

    const delay = nextAccess - Date.now();
    if (delay > 0) await wait(delay, signal);
    checkAbort(signal);
    nextAccess = Date.now() + MIN_INTERVAL;
    const url = new URL(config.endpoint);
    url.searchParams.set("format","jsonv2");
    url.searchParams.set("limit","1");
    url.searchParams.set("addressdetails","1");
    url.searchParams.set("q",normalized);
    try {
      const timeout = AbortSignal.timeout(15000);
      const response = await fetch(url, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: config.userAgent && typeof window === "undefined" ? { "User-Agent": config.userAgent } : undefined,
      });
      if (response.status === 404) throw new DataError("NOT_FOUND", "We couldn't find that place. Check the spelling or try another search.");
      if (response.status === 429) throw new DataError("RATE_LIMITED", "Place search is busy. Please wait and try again.");
      if (!response.ok) throw new DataError("NETWORK", "Could not reach place search. Try again or use a demo town.");
      const matches: unknown = await response.json();
      checkAbort(signal);
      if (!Array.isArray(matches)) throw new Error("Unexpected geocoder response.");
      if (!matches.length) throw new DataError("NOT_FOUND", "We couldn't find that place. Check the spelling or try another search.");
      const result: unknown = matches[0];
      if (!isResult(result)) throw new Error("Missing coordinates or display name.");
      const lat = Number(result.lat);
      const lon = Number(result.lon);
      if (!result.lat.trim() || !result.lon.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180) {
        throw new Error("Invalid coordinates in geocoder response.");
      }
      const cc = result.address?.country_code;
      const place: Place = { center: { lat, lon }, label: result.display_name, name: formatPlaceName(result), ...(cc && /^[a-z]{2}$/i.test(cc) ? { countryCode: cc.toUpperCase() } : {}) };
      const oldest = cache.keys().next();
      if (cache.size >= CACHE_SIZE && !oldest.done) cache.delete(oldest.value);
      cache.set(key, place);
      return { ...place, center: { ...place.center } };
    } catch (error) {
      throw asDataError(error, "Could not reach place search. Try again or use a demo town.", signal);
    }
  });
  queue = task.catch(() => {});
  return withAbort(task, signal);
}
