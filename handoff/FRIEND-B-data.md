# Friend B pack: Map-data pipeline + demo towns + pitch research

**Your job:** everything that fetches real map data and turns it into one `Bundle` object, baked demo towns so the demo works offline, and fact-checked pitch numbers.

**How to use this pack**
1. Open a new ChatGPT chat. Paste **Prompt 1 (the brief)** in full.
2. Then paste Prompts 2 → 7 in order, testing between steps.
3. Use the **Fix prompt** when something breaks, and the **Review prompt** before handing in.
4. **The team is blocked on `public/demo/ellicott-city.json`.** Send it the moment Prompt 5 produces it, even before the rest.

---

## Prompt 1: the brief (paste everything from here down to "Prompt 2")

You are helping build **Evac**, a hackathon game (theme: Game Development). You type your real address, the game builds your actual neighbourhood in 3D from OpenStreetMap, a flood rises using real terrain elevation, and you have to pack, drive out, and help a neighbour. At the end you get a printable personal evacuation plan.

A teammate is building the 3D game and flood simulation. **My job (with your help): everything that fetches real map data and turns it into one `Bundle` object, plus baked demo towns so the demo works with no internet, plus fact-checked pitch research.** The game only ever sees a `Bundle`, so follow the contract exactly. Always give me **complete files**, never fragments.

### Tech rules (strict)
- TypeScript 5.6 (strict, `noUncheckedIndexedAccess: true`). Code in `src/data/` must run in the **browser** (live address search). The bake script runs in **Node 20+** via `npx tsx`.
- Allowed dependencies: `pngjs` + `@types/pngjs` (Node PNG decoding, bake only), `tsx` (dev), and `vitest`. Nothing else. Use the built-in `fetch`.
- **Be a polite API citizen** (free community services):
  - Nominatim: at most 1 request per second, no bulk geocoding, never autocomplete on keystrokes. In Node, set `User-Agent: Evac-hackathon/1.0 (student project)`.
  - Overpass: `[timeout:25]`, one request per bundle, and on HTTP 429 or 504 retry **once** after 5 s on the fallback endpoint.
  - No personal info (emails, names) in any request.
- Every `Bundle` carries `source.attribution = "© OpenStreetMap contributors · Elevation: Mapzen Terrain Tiles (AWS Open Data)"`.

### The contract: `src/contracts.ts` (only these types matter to me; copy them unchanged, never edit)
```ts
export interface LatLon { lat: number; lon: number }

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  nodes?: number[];              // ways: node ids in order (needed to connect roads)
  geometry?: LatLon[];           // ways: coords in the same order as nodes
  members?: { type: 'node' | 'way' | 'relation'; ref: number; role: string; geometry?: LatLon[] }[];
}

/** Elevation grid in metres. Row 0 is the NORTH edge, column 0 is the WEST edge. */
export interface ElevationGrid {
  south: number; west: number; north: number; east: number;
  cols: number; rows: number;
  data: number[];                // rows*cols, row-major, metres, rounded to 0.1, no NaN/null
}

export interface Bundle {
  version: 1;
  name: string;                  // "Ellicott City, MD"
  address: string;               // full geocoder label
  center: LatLon;                // searched point
  bbox: { south: number; west: number; north: number; east: number };
  osm: OsmElement[];
  elevation: ElevationGrid;
  source: { attribution: string; elevation: 'terrarium' | 'flat'; fetchedAt: string };
}

export interface DemoTown { id: string; name: string; blurb: string; file: string /* "demo/ellicott-city.json" */ }
```

### Spec: `src/data/`
- **`errors.ts`:** `class DataError extends Error { code: 'NOT_FOUND' | 'NETWORK' | 'RATE_LIMITED' | 'EMPTY_AREA' | 'ABORTED' }`. Messages are friendly and shown to players as-is.
- **`geocode.ts`:** `geocode(query, signal?) → { center, label, name }`
  - Calls `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=…`
  - `name` = "Town, ST", from city/town/village/suburb plus the state code from `ISO3166-2-lvl4` ("US-MD" → "MD"), otherwise the country.
- **`overpass.ts`:** `fetchOsm(bbox, signal?) → OsmElement[]`
  - Endpoints: `https://overpass-api.de/api/interpreter`, falling back to `https://overpass.kumi.systems/api/interpreter`, as a POST with `data=…`.
  - One query, inside the bbox, for:
    - `way["building"]`
    - `way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]`
    - `way` + `relation["natural"="water"]`
    - `way["waterway"~"^(river|stream|canal|drain)$"]`
    - `way["leisure"="park"]` and `way["landuse"~"^(grass|forest|meadow|recreation_ground)$"]`
    - `node` + `way["amenity"~"^(school|community_centre|hospital|townhall|place_of_worship|fire_station|library)$"]`
  - End the query with `out geom;`. Ways must include both `nodes` and `geometry`.
  - Trim tags to: building, building:levels, height, highway, name, oneway, bridge, tunnel, layer, natural, waterway, water, leisure, landuse, amenity, addr:street, addr:housenumber. Round coordinates to 6 decimals.
- **`terrain.ts`:**
  - `type DecodePng = (bytes: ArrayBuffer) => Promise<{width, height, data /* RGBA */}>`
  - `decodePngBrowser` (createImageBitmap + OffscreenCanvas, falling back to `<canvas>`)
  - `fetchElevation(bbox, decode, signal?) → ElevationGrid`
  - `flatElevation(bbox)` (all zeros)
  - Tiles: `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` at **z = 15**, every tile covering the bbox (Web Mercator slippy maths), fetched in parallel. Decode with `height = (R*256 + G + B/256) - 32768`, bilinear-resample to **128×128** (row 0 = north), round to 0.1, and replace values < -100 or > 9000 with the nearest valid neighbour.
- **`bundle.ts`:**
  - `bboxAround(center, radiusM = 650)`
  - `fetchBundle(place, { decode, radiusM?, signal?, onProgress?(step: 'osm' | 'elevation' | 'done') })`: fetches OSM and elevation **in parallel**. If elevation fails, fall back to flat with `source.elevation = 'flat'`. If OSM fails, throw.
  - `validateBundle(b) → string[]`: needs at least 30 highway ways, at least 1 building, and a valid grid. If there are under 30 roads, throw `EMPTY_AREA`: "This area doesn't have enough mapped streets yet. Try a demo town."
  - `loadDemo(town) → Bundle`, via `fetch(town.file)`.

### Spec: `scripts/bake.ts` (run with `npx tsx scripts/bake.ts`)
- Same `src/data` functions, with a pngjs `DecodePng` and the Node User-Agent. Wait at least 1.1 s between Nominatim calls.
- Writes minified `public/demo/<id>.json` (**< 4 MB each**) plus `public/demo/index.json` (`DemoTown[]`).
- Towns, in priority order:
  1. **ellicott-city**: Main Street, Ellicott City, MD (deadly flash floods in 2016 and 2018).
  2. **hoboken**: Hoboken, NJ (Hurricane Sandy storm surge, 2012).
  3. One more flood-prone neighbourhood with good OSM coverage and hills.
- Each gets a fact-checked one-sentence `blurb`.

### Spec: tests, `src/data/data.test.ts` (vitest, no network)
- Every baked file passes `validateBundle`, has a 128×128 grid and no NaN.
- `bboxAround` is about 1.3 km on each side; the tile maths is correct for a known lat/lon.
- `name` formatting works on a canned Nominatim response.

### Spec: `PITCH-FACTS.md`
For each item give the number, a plain-English line and the **source URL**. Government, academic or major-news sources only. **Never invent a number**; say "not found" instead.
1. Share of US households with an emergency evacuation plan (FEMA National Household Survey).
2. US flood deaths involving vehicles ("Turn Around Don't Drown", weather.gov).
3. How much moving water floats or carries away a car, and knocks over an adult (weather.gov).
4. The Ellicott City floods of 2016 and 2018: what happened, how fast the water rose, casualties.
5. Hurricane Sandy's flooding in Hoboken: how much of the city.
6. How many people live in US flood-prone areas, stating the definition (FEMA vs. First Street Foundation).
7. Evidence that drills or simulations improve real evacuation response.

**Confirm you understand by listing the files you'll create, the order you'll build them in, and any questions. Don't write code yet.**

---

## Prompt 2: setup + errors + geocoding
> Give me the exact commands to set up a Node 20 + TypeScript project folder with vitest, tsx, pngjs and @types/pngjs (pin exact versions), and a strict tsconfig with noUncheckedIndexedAccess. Then give me complete files for `src/contracts.ts` (exactly as in the brief), `src/data/errors.ts` and `src/data/geocode.ts`. Geocode must map HTTP errors to DataError codes (429 → RATE_LIMITED, network failure → NETWORK, empty result → NOT_FOUND, abort → ABORTED), and export a pure helper `formatPlaceName(nominatimResult)` I can unit-test.

## Prompt 3: Overpass
> Now write complete `src/data/overpass.ts` to the spec. Show me the full Overpass QL query as a function `buildQuery(bbox)`. Include the endpoint fallback and the single retry on 429/504, tag trimming, coordinate rounding, and AbortSignal support. Make sure ways come back with both `nodes` and `geometry` (explain which `out` mode guarantees that).

## Prompt 4: terrain tiles
> Now write complete `src/data/terrain.ts` to the spec. Include pure, exported helpers `lonLatToTile(lon, lat, z)`, `tileToLonLat(x, y, z)` and `decodeTerrarium(r, g, b)` so they can be unit-tested. Stitch every covering z15 tile into one mosaic, then bilinear-sample a 128×128 grid over the bbox (row 0 = north). Explain how you handle a bbox that spans tile boundaries. Also write `decodePngBrowser`.

## Prompt 5: bundle + bake script (send ellicott-city.json the moment this works)
> Now write complete `src/data/bundle.ts` and `scripts/bake.ts` to the spec. The bake script takes optional town ids as CLI args (e.g. `npx tsx scripts/bake.ts ellicott-city`), waits ≥1.1 s between geocodes, prints each bundle's size, way counts (buildings, roads, water) and elevation min/max, refuses to write a file that fails validateBundle or is > 4 MB, and finally writes `public/demo/index.json`. Use pngjs for decoding in Node.

## Prompt 6: tests
> Write complete `src/data/data.test.ts` (vitest, no network calls) covering the tests in the brief: baked files are valid with a 128×128 grid and no NaN; bboxAround size; known tile coordinates (e.g. lon -76.80, lat 39.27 at z15); decodeTerrarium on known RGB values; formatPlaceName on a canned Nominatim JSON response. Then give me a tiny browser test page (`index.html` + `main.ts`) with an address box that runs geocode → fetchBundle and prints the counts, so I can check the live path in Chrome.

## Prompt 7: pitch research
> Now do the PITCH-FACTS.md research from the brief. For each of the 7 questions, give the number, one plain-English sentence for a slide, and the exact source URL. If you're not certain of a number, say so and tell me where to verify it rather than guessing. Finish with a suggested 20-second opening line for the pitch that uses the strongest two facts.

## Fix prompt (use whenever something breaks)
> Here is the exact error / output: [paste the full terminal output]. Here is the current file: [paste the file]. Find the root cause and return the complete corrected file. Don't change the contract types or add dependencies beyond the allowed list.

## Review prompt (run before handing in)
> Act as a strict code reviewer. Check all my files against the brief: the contract is unchanged; strict TS is safe under noUncheckedIndexedAccess (no `any`); browser code doesn't import Node modules; the polite-API rules are followed (rate limits, single retry, User-Agent only in Node, no personal data); errors map to the right DataError codes; the elevation grid is 128×128 with row 0 = north and no NaN; baked files are under 4 MB; and every pitch fact has a real source URL. List the problems, then give corrected complete files.

---

## Done checklist
- [ ] `npx tsc --noEmit` and `npx vitest run` both pass.
- [ ] `public/demo/ellicott-city.json`, `hoboken.json`, the third town and `index.json` exist, each < 4 MB and valid.
- [ ] Live geocode → fetchBundle works in Chrome for a real address.
- [ ] Friendly errors for not found, no network, rate limited, empty area.
- [ ] `PITCH-FACTS.md` has a source for every number.

**Send back:** `src/data/*`, `scripts/bake.ts`, `public/demo/*`, `src/data/data.test.ts`, `PITCH-FACTS.md`, and the exact `npm install` line used.
