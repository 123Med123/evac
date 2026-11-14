import { readFileSync, statSync } from "node:fs";
import { describe, expect, it, vi, afterEach } from "vitest";
import type { Bundle, DemoTown, OsmElement } from "../contracts";
import { assembleBundle, bboxAround, fetchBundle, loadDemo, validateBundle } from "./bundle";
import { configureGeocoder, formatPlaceName, geocode } from "./geocode";
import { buildQuery, configureOverpass, fetchOsm, normalizeOsm } from "./overpass";
import { decodePngBrowser, decodeTerrarium, fetchElevation, flatElevation, lonLatToTile, tileToLonLat } from "./terrain";

const root = new URL("../../public/", import.meta.url);
const towns = JSON.parse(readFileSync(new URL("demo/index.json", root), "utf8")) as DemoTown[];
const place = { center: { lat: 39.26746, lon: -76.79694 }, label: "Main Street, Ellicott City, Maryland", name: "Ellicott City, MD" };
const bbox = bboxAround(place.center);

const validTown = JSON.parse(readFileSync(new URL("demo/ellicott-city.json", root), "utf8")) as Bundle;
const fixture = {
  lat: "39.26746",
  lon: "-76.79694",
  display_name: "Main Street, Ellicott City, Maryland, United States",
  address: { town: "Ellicott City", "ISO3166-2-lvl4": "US-MD", country: "United States" },
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  configureOverpass({ primary: "https://overpass-api.de/api/interpreter" });
});

describe("offline demos", () => {
  it("lists the original towns and the four Indian demos", () => {
    expect(towns.map((town) => town.id)).toEqual(["ellicott-city", "hoboken", "johnstown", "hyderabad-hussainsagar", "hyderabad-musi", "chennai-velachery", "mumbai-mithi"]);
  });

  for (const town of towns) {
    it(`ships a valid, non-flat bundle for ${town.name} under 4 MB`, () => {
      const url = new URL(town.file, root);
      const bundle: unknown = JSON.parse(readFileSync(url, "utf8"));
      expect(validateBundle(bundle)).toEqual([]);
      const typed = bundle as Bundle;
      expect(typed.name).toBe(town.name);
      expect(typed.elevation).toMatchObject({ cols: 128, rows: 128 });
      expect(typed.elevation.data).toHaveLength(128 ** 2);
      expect(typed.elevation.data.every(Number.isFinite)).toBe(true);
      expect(typed.source.elevation).toBe("terrarium");
      expect(Math.max(...typed.elevation.data)).toBeGreaterThan(Math.min(...typed.elevation.data));
      expect(statSync(url).size).toBeLessThan(4_000_000);
    });
  }

  it("keeps every river outline closed and shared road nodes consistent", () => {
    for (const { file } of towns) {
      const bundle = JSON.parse(readFileSync(new URL(file, root), "utf8")) as Bundle;
      const roadNodes = new Map<number, string>();
      for (const element of bundle.osm) {
        if (element.type === "way" && element.tags?.highway) {
          for (const [index, id] of element.nodes!.entries()) {
            const { lat, lon } = element.geometry![index]!;
            const coord = `${lat},${lon}`;
            expect(roadNodes.get(id) ?? coord).toBe(coord);
            roadNodes.set(id, coord);
          }
        }
        if (element.type !== "relation" || element.tags?.natural !== "water") continue;
        const members = element.members!.filter((member) => member.type === "way");
        expect(members.length).toBeGreaterThan(0);
        const endpoints = new Map<string, number>();
        for (const member of members) {
          expect(member.geometry?.length).toBeGreaterThanOrEqual(2);
          const geometry = member.geometry!;
          for (const { lat, lon } of [geometry[0]!, geometry.at(-1)!]) {
            const key = `${member.role}:${lat},${lon}`;
            endpoints.set(key, (endpoints.get(key) ?? 0) + 1);
          }
        }
        expect([...endpoints.values()].every((count) => count % 2 === 0)).toBe(true);
      }
    }
  });

  it("rejects sparse, out-of-range, and incorrectly flagged flat terrain", () => {
    const broken = structuredClone(validTown);
    delete broken.elevation.data[0];
    expect(validateBundle(broken).join(" ")).toContain("Elevation");
    broken.elevation.data[0] = 9001;
    expect(validateBundle(broken).join(" ")).toContain("Elevation");
    broken.elevation.data[0] = 80;
    broken.source.elevation = "flat";
    expect(validateBundle(broken).join(" ")).toContain("Elevation");
  });

  it("loads a baked town through the public loader", async () => {
    const fetcher = vi.fn(async () => Response.json(validTown));
    vi.stubGlobal("fetch", fetcher);
    const town = towns[0]!;
    await expect(loadDemo(town)).resolves.toEqual(validTown);
    expect(fetcher).toHaveBeenCalledWith("demo/ellicott-city.json", { signal: undefined });
  });

  it("rejects non-finite terrain and a disconnected way geometry array", () => {
    const broken = structuredClone(validTown);
    broken.elevation.data[55] = NaN;
    const way = broken.osm.find((feature) => feature.type === "way")!;
    way.geometry?.pop();
    expect(validateBundle(broken)).toEqual(expect.arrayContaining([
      expect.stringContaining("invalid coordinates or geometry"),
      expect.stringContaining("finite 128×128 grid"),
    ]));
  });
});

describe("terrain", () => {
  it("slices a roughly 1.3 km square around the centre", () => {
    const { south, west, north, east } = bbox;
    const metresPerDegree = 6371008.8 * Math.PI / 180;
    expect((north - south) * metresPerDegree).toBeCloseTo(1300, 4);
    expect((east - west) * metresPerDegree * Math.cos(place.center.lat * Math.PI / 180)).toBeCloseTo(1300, 4);
  });

  it("converts known points and tile corners", () => {
    expect(lonLatToTile(0, 0, 1)).toEqual({ x: 1, y: 1 });
    expect(lonLatToTile(-76.80, 39.27, 15)).toEqual({ x: 9393, y: 12491 });
    const corner = tileToLonLat(9393, 12491, 15);
    expect(corner.lon).toBeCloseTo(-76.805419921875, 10);
    const inside = tileToLonLat(9393.5, 12491.5, 15);
    expect(lonLatToTile(inside.lon, inside.lat, 15)).toEqual({ x: 9393, y: 12491 });
  });

  it("decodes signed Terrarium metres", () => {
    expect(decodeTerrarium(128, 0, 0)).toBe(0);
    expect(decodeTerrarium(128, 0, 128)).toBe(0.5);
    expect(decodeTerrarium(127, 255, 0)).toBe(-1);
    expect(decodeTerrarium(128, 100, 128)).toBe(100.5);
  });

  it("stitches neighbouring tiles with the north edge first", async () => {
    const west = 9393, east = 9394, north = 12490, south = 12491;
    const nw = tileToLonLat(west + .75, north + .75, 15);
    const se = tileToLonLat(east + .25, south + .25, 15);
    const fetcher = vi.fn(async (url: string) => {
      const code = (url.includes("/9394/") ? 40 : 10) + (url.endsWith("/12491.png") ? 60 : 0);
      return new Response(Uint8Array.of(code));
    });
    vi.stubGlobal("fetch", fetcher);
    const decode = async (bytes: ArrayBuffer) => {
      const code = new Uint8Array(bytes)[0]!;
      const pixels = new Uint8Array(256 * 256 * 4);
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = 128;
        pixels[i + 1] = code;
        pixels[i + 3] = 255;
      }
      return { width: 256, height: 256, data: pixels };
    };
    const grid = await fetchElevation({ north: nw.lat, west: nw.lon, south: se.lat, east: se.lon }, decode);
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect([grid.data[0], grid.data[127], grid.data[16256], grid.data.at(-1)]).toEqual([10, 40, 70, 100]);

    const seamWest = tileToLonLat(east, north + .5, 15);
    const seamEast = tileToLonLat(east + .1, north + .6, 15);
    const seam = await fetchElevation({ north: seamWest.lat, west: seamWest.lon, south: seamEast.lat, east: seamEast.lon }, decode);
    expect(seam.data[0]).toBe(25);
  });
});

describe("geocoder", () => {
  it("formats a town and state or a town and country", () => {
    expect(formatPlaceName(fixture)).toBe("Ellicott City, MD");
    expect(formatPlaceName({ address: { city: "Hyderabad", country: "India" } })).toBe("Hyderabad, India");
    expect(formatPlaceName({ display_name: "Hill Road, India" })).toBe("Hill Road");
  });

  it("sends a submitted query once and caches its parsed result", async () => {
    const fetcher = vi.fn(async () => Response.json([fixture]));
    vi.stubGlobal("fetch", fetcher);
    configureGeocoder({ endpoint: "https://geocoder.test/search", userAgent: "Evac-hackathon/1.0 (student project)" });
    const one = await geocode("Main Street, Ellicott City");
    one.center.lat = 0;
    const two = await geocode(" Main Street,  Ellicott City  ");
    expect(two).toMatchObject({ name: "Ellicott City, MD", center: place.center });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(expect.objectContaining({ search: expect.stringContaining("addressdetails=1") }),
      expect.objectContaining({ headers: { "User-Agent": "Evac-hackathon/1.0 (student project)" } }));
  });

  it("maps empty search, rate limiting, offline and abort to friendly codes", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new TypeError("offline"));
    vi.stubGlobal("fetch", fetcher);
    configureGeocoder({ endpoint: "https://errors.test/search" });
    for (const [query, code] of [["Missing", "NOT_FOUND"], ["Busy", "RATE_LIMITED"], ["Offline", "NETWORK"]]) {
      const result = expect(geocode(query!)).rejects.toMatchObject({ code });
      await vi.advanceTimersByTimeAsync(1100);
      await result;
    }
    const controller = new AbortController();
    controller.abort();
    await expect(geocode("Cancelled", controller.signal)).rejects.toMatchObject({ code: "ABORTED" });
  });
});

describe("Overpass and live bundle assembly", () => {
  it("requests node IDs and geometry in one bounded query", () => {
    const query = buildQuery(bbox);
    expect(query).toContain("[out:json][timeout:25];");
    expect(query).toContain('relation["natural"="water"]');
    expect(query).toContain('node["amenity"');
    expect(query.endsWith("out geom;")).toBe(true);
  });

  it("keeps way node order, rounds coordinates, and trims tags", () => {
    const result = normalizeOsm({ elements: [
      { type: "way", id: 10, nodes: [11, 12], geometry: [{ lat: 39.12345677, lon: -76 }, { lat: 39.1, lon: -76.1 }], tags: { highway: "primary", surface: "gravel" } },
      { type: "way", id: 20, nodes: [21, 22], geometry: [{ lat: 39, lon: -76 }] },
    ] });
    expect(result).toEqual([
      { type: "way", id: 10, nodes: [11, 12], geometry: [{ lat: 39.123457, lon: -76 }, { lat: 39.1, lon: -76.1 }], tags: { highway: "primary" } },
    ]);
  });

  it.each([429, 504])("retries HTTP %d exactly once on the fallback", async (status) => {
    vi.useFakeTimers();
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status })).mockResolvedValueOnce(Response.json({ elements: [] }));
    vi.stubGlobal("fetch", fetcher);
    const result = fetchOsm(bbox);
    await vi.advanceTimersByTimeAsync(4999);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenNthCalledWith(2, "https://overpass.private.coffee/api/interpreter",
      expect.objectContaining({ method: "POST", body: expect.any(URLSearchParams) }));
  });

  it("accepts an alternate deployment endpoint and keeps the request bounded", async () => {
    configureOverpass({ primary: "https://overpass.example/api/interpreter" });
    const fetcher = vi.fn(async () => Response.json({ elements: [] }));
    vi.stubGlobal("fetch", fetcher);
    await expect(fetchOsm(bbox)).resolves.toEqual([]);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledWith("https://overpass.example/api/interpreter",
      expect.objectContaining({ method: "POST", body: new URLSearchParams({ data: buildQuery(bbox) }) }));
  });

  it("aborts a queued retry without contacting the fallback", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", fetcher);
    const controller = new AbortController();
    const result = expect(fetchOsm(bbox, controller.signal)).rejects.toMatchObject({ code: "ABORTED" });
    await vi.advanceTimersByTimeAsync(50);
    controller.abort();
    await result;
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("marks failed elevation as flat while preserving the content and progress", async () => {
    const fetcher = vi.fn(async (url: string) => url.includes("overpass-api")
      ? Response.json({ elements: validTown.osm })
      : new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetcher);
    const progress = vi.fn();
    const bundle = await fetchBundle(place, { decode: decodePngBrowser, onProgress: progress });
    expect(bundle.source.elevation).toBe("flat");
    expect(bundle.elevation).toEqual(flatElevation(bbox));
    expect(validateBundle(bundle)).toEqual([]);
    expect(progress.mock.calls).toEqual([["osm"], ["elevation"], ["done"]]);
  });

  it("reports a sparse map as EMPTY_AREA", () => {
    const osm: OsmElement[] = validTown.osm.filter((element) => !element.tags?.highway);
    expect(() => assembleBundle(place, bbox, osm, flatElevation(bbox), "flat")).toThrow(
      expect.objectContaining({ code: "EMPTY_AREA" }),
    );
  });
});
