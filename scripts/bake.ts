import { mkdir, readFile, stat, writeFile, rename, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import type { Bundle, DemoTown } from "../src/contracts";
import { assembleBundle, bboxAround, fetchBundle, validateBundle } from "../src/data/bundle";
import { configureGeocoder, geocode, type Place } from "../src/data/geocode";
import { configureOverpass } from "../src/data/overpass";
import { fetchElevation, type DecodePng } from "../src/data/terrain";
import { osmFromMapExport } from "./osm-snapshot";

const USER_AGENT = "Evac-hackathon/1.0 (student project)";
const OUT_DIR = fileURLToPath(new URL("../public/demo/", import.meta.url));
const MAX_BYTES = 4_000_000;
const TOWNS: ReadonlyArray<DemoTown & { place: Place }> = [
  {
    id: "ellicott-city", name: "Ellicott City, MD", file: "demo/ellicott-city.json",
    blurb: "Flash floods tore through Main Street in 2016 and 2018; in 2018 a creek rose five feet in 24 minutes.",
    place: { center: { lat: 39.26746, lon: -76.79694 }, label: "Main Street, Ellicott City, Maryland, USA", name: "Ellicott City, MD" },
  },
  {
    id: "hoboken", name: "Hoboken, NJ", file: "demo/hoboken.json",
    blurb: "Hurricane Sandy's storm surge flooded 80% of the city in 2012.",
    place: { center: { lat: 40.739997, lon: -74.030124 }, label: "Washington Street, Hoboken, New Jersey, USA", name: "Hoboken, NJ" },
  },
  {
    id: "johnstown", name: "Johnstown, PA", file: "demo/johnstown.json",
    blurb: "In 1889 a dam failure sent a flood wave down this valley into downtown.",
    place: { center: { lat: 40.330238, lon: -78.925078 }, label: "Washington Street near Point Park, Johnstown, Pennsylvania, USA", name: "Johnstown, PA" },
  },
];

const decodePng: DecodePng = async (bytes) => {
  const { width, height, data } = PNG.sync.read(Buffer.from(bytes));
  return { width, height, data };
};

async function writeJson(file: string, bytes: string): Promise<void> {
  const temp = join(OUT_DIR, `.${file}.${process.pid}.tmp`);
  try {
    await writeFile(temp, bytes);
    await rename(temp, join(OUT_DIR, file));
  } finally {
    await rm(temp, { force: true });
  }
}

async function exportBundle(place: Place, cacheFile: string): Promise<Bundle> {
  const bbox = bboxAround(place.center);
  const raw: unknown = JSON.parse(await readFile(cacheFile, "utf8"));
  const relationsFile = cacheFile.replace(/\.osm\.json$/, ".relations.json");
  const relationExports = await readFile(relationsFile, "utf8").then(
    (text): unknown[] => [JSON.parse(text)],
    (error: NodeJS.ErrnoException): unknown[] => {
      if (error.code === "ENOENT") return [];
      throw error;
    },
  );
  const osm = osmFromMapExport(raw, relationExports);
  const grid = await fetchElevation(bbox, decodePng);
  return assembleBundle(place, bbox, osm, grid, "terrarium");
}

async function main(): Promise<void> {
  const ids = new Set<string>();
  let useGeocoder = false;
  let cacheDir: string | undefined;
  for (const argument of process.argv.slice(2)) {
    if (argument === "--geocode") useGeocoder = true;
    else if (argument.startsWith("--osm-cache=")) cacheDir = resolve(argument.slice("--osm-cache=".length));
    else if (TOWNS.some((town) => town.id === argument)) ids.add(argument);
    else throw new Error(`Unknown town or option: ${argument}`);
  }
  if (useGeocoder && cacheDir) throw new Error("Use the fixed town centres when reading cached map exports.");
  if (useGeocoder) {
    const endpoint = process.env.EVAC_GEOCODER_URL;
    if (!endpoint) throw new Error("Set EVAC_GEOCODER_URL to an approved /search endpoint when using --geocode.");
    configureGeocoder({ endpoint, userAgent: USER_AGENT });
  }
  const overpass = process.env.EVAC_OVERPASS_URL;
  if (overpass) configureOverpass({ primary: overpass });
  await mkdir(OUT_DIR, { recursive: true });

  for (const town of TOWNS) {
    if (ids.size && !ids.has(town.id)) continue;
    const place = useGeocoder ? await geocode(town.place.label) : town.place;
    const cacheFile = cacheDir ? join(cacheDir,`${town.id}.osm.json`) : undefined;
    const bundle = cacheFile ? await exportBundle(place, cacheFile) : await fetchBundle(place, { decode: decodePng });
    const errors = validateBundle(bundle);
    if (errors.length) throw new Error(`${town.id}: ${errors.join(" ")}`);
    if (bundle.source.elevation !== "terrarium") throw new Error(`${town.id}: no real elevation grid. Retry when the tile endpoint is available.`);
    const json = JSON.stringify(bundle);
    const bytes = Buffer.byteLength(json);
    if (bytes >= MAX_BYTES) throw new Error(`${town.id}: ${bytes} bytes exceeds the demo budget.`);

    const count = (tag: string) => bundle.osm.filter((e) => e.type === "way" && Boolean(e.tags?.[tag])).length;
    const water = bundle.osm.filter((e) =>
      (e.type === "way" || e.type === "relation") && (e.tags?.natural === "water" || Boolean(e.tags?.waterway))).length;
    const { data } = bundle.elevation;
    await writeJson(`${town.id}.json`,json);
    console.log(`${town.id}: ${bytes.toLocaleString("en-US")} bytes, ${count("building")} buildings, ${count("highway")} roads, ${water} water features, ${Math.min(...data)} to ${Math.max(...data)} m`);
  }

  const index: DemoTown[] = [];
  for (const { id, name, blurb, file } of TOWNS) {
    const exists = await stat(join(OUT_DIR,`${id}.json`)).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return undefined;
      throw error;
    });
    if (exists?.isFile()) index.push({ id, name, blurb, file });
  }
  await writeJson("index.json", JSON.stringify(index));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Could not bake a demo town.");
  process.exitCode = 1;
});
