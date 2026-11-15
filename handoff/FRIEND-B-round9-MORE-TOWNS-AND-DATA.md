# Friend B, Round 9: more real towns, checks on every map, offline place search, reliable generation (target: 10 to 14 hours)

Thank you for Round 8 (the offline place maps, the Windows package, the tests). Medhansh has seen `Evac-Windows.zip`. **Important:** it was built from an older copy of the game (it has no Easy mode, no accounts, no high-score database, no new Home page). The final game is in the repository, so we keep the final game and take your DATA and TESTS from the package. So this round is about data and checks, not packaging.

The judges check that **Evac works with no internet**. Today the game ships 7 hand-checked towns. Your Round 8 package has about 30 more city maps in `dist/places/*.json.gz`. This round turns those maps and a dozen new ones into **verified** towns a person can finish in Easy mode. Work in the order given. Do not change file formats: the game loads files by name and shape.

Rules everywhere:
- **Honest data only.** Never invent a number. If a download fails, say so and stop for that town. Every claim has a source URL and the date checked.
- **Licences.** OpenStreetMap is ODbL ("© OpenStreetMap contributors"). Every other source needs its licence written in `Round9/LICENCES-DATA.md` next to the file that uses it.
- **Size.** Each bundle under 4 MB uncompressed (the `MAX_BYTES = 4_000_000` limit in `scripts/bake.ts`). The whole new set under 40 MB.
- Send partial zips and say what is finished: `Evac-Round9-FriendB-partN.zip`, folder `Round9/`, plus `Round9/README.md` with every task DONE / PARTLY / NOT DONE and one line why.

---------------------------------------------------------------------
## PART 1: Audit your Round 8 city maps (3 hours, do this first)

`dist/places/*.json.gz` has an index (`index.json`: `id, name, country, state, lat, lon, aliases, file, blurb, population`) and one gzip bundle per city. Your own CREDITS.md says some maps are "older demo maps reused for several cities and retain their original bounds". That would put a player in the wrong city.

**1.1 Truth table.** Script `Round9/audit/places-audit.mjs` (Node 20, no libraries) that for every place in `index.json` reads the bundle and prints into `Round9/audit/PLACES-AUDIT.csv`: `id, name, indexLat, indexLon, bundleCenterLat, bundleCenterLon, distanceMetresBetween, bboxWidthMetres, bboxHeightMetres, bytes, roads, buildings, shelters, shelterNames, largestRoadComponentPercent, homeToNearestShelterMetres, deadEndPercent, waterAreaKm2, verdict`. `verdict` is `OK`, `WRONG-CITY` (centre more than 3 km from the index point), `DUPLICATE` (same bundle bytes as another city), or `WEAK` (fails the acceptance rules below). Run it and send the CSV.
**1.2 Fix or drop.** For every `WRONG-CITY`, `DUPLICATE` and `WEAK` place: re-bake it properly (centred on the named city, a flood-prone part such as a riverside or coastal neighbourhood) or remove it from the index. Say which in `Round9/audit/FIXES.md`.
**1.3 Names.** For every place, check the label and aliases are right (native script spellings, no wrong country code). Write errors in `Round9/audit/NAMES.md`.

**Acceptance rules (used everywhere in this pack, every item PASS/FAIL in the report):**
- `largestRoadComponentPercent` at least 90.
- At least 3 shelters (school, hospital, place of worship, community centre, fire station, stadium...) inside the playable area, each within 300 m of a road in the main road component.
- Straight-line home-to-nearest-shelter between 400 m and 3000 m.
- Home is not inside water and not on a disconnected piece of road.
- At least 25 named streets (names from OSM, not invented).
- Under 4 MB.

---------------------------------------------------------------------
## PART 2: Twelve new flood towns with real events (the big job, 5 to 7 hours)

Bake each with your pipeline in the same bundle shape as `public/demo/ellicott-city.json` (the river outline fix included). Deliver in `Round9/demo/`: `<id>.json`, `<id>.flood.json` (Round 3 format: `town, event, gauge, source, startISO, minutes, points, notes`; real gauge or tide record where one exists, otherwise start `notes` with `reconstructed, not measured`), and one object per town in `Round9/demo/index-additions.json` with the fields of `public/demo/index.json`: `id, name, blurb, file, source`.

Choose **12** (at least 4 outside the US, at least 3 where people really had to flee water). If a town cannot be baked well, replace it and say why in `Round9/NOTES.md`.

| id | place | the real event (check facts yourself) |
|---|---|---|
| new-orleans-lower-9th | Lower Ninth Ward, New Orleans, USA | Hurricane Katrina levee failures, 2005 |
| houston-meyerland | Meyerland, Houston, USA | Hurricane Harvey, 2017 |
| venice-san-marco | San Marco, Venice, Italy | acqua alta, 12 Nov 2019 |
| brisbane-west-end | West End, Brisbane, Australia | Brisbane River flood, Jan 2011 |
| lismore-nsw | Lismore, NSW, Australia | Wilsons River flood, Feb 2022 |
| bad-neuenahr | Bad Neuenahr-Ahrweiler, Germany | Ahr valley flood, July 2021 |
| valencia-paiporta | Paiporta, Valencia, Spain | DANA flash flood, Oct 2024 |
| kerala-kuttanad | Kuttanad, Alappuzha, India | Kerala floods, Aug 2018 |
| srinagar-rajbagh | Rajbagh, Srinagar, India | Jhelum flood, Sept 2014 |
| patna-rajendra-nagar | Rajendra Nagar, Patna, India | urban flooding, Sept 2019 |
| surat-adajan | Adajan, Surat, India | Tapi flood, Aug 2006 |
| marikina-manila | Marikina, Metro Manila, Philippines | Typhoon Ondoy, Sept 2009 |
| karachi-malir | Malir, Karachi, Pakistan | monsoon flooding, 2022 |
| dhaka-mirpur | Mirpur, Dhaka, Bangladesh | monsoon waterlogging |
| jakarta-kampung-melayu | Kampung Melayu, Jakarta, Indonesia | Ciliwung floods, Jan 2020 |
| bangkok-bang-phlat | Bang Phlat, Bangkok, Thailand | Chao Phraya floods, 2011 |
| lagos-lekki | Lekki, Lagos, Nigeria | coastal and rain flooding |
| mocoa-colombia | Mocoa, Colombia | Mulato river avalanche, 2017 |
| kolkata-behala | Behala, Kolkata, India | Cyclone Amphan, 2020 |

Each town also needs a row in `Round9/BAKE-REPORT.csv` (computed by script, not typed) with the same columns as PLACES-AUDIT, and must pass every acceptance rule above. A failing town is replaced, not shipped.

---------------------------------------------------------------------
## PART 3: Check the 7 shipped towns (2 hours)
**3.1** Run the audit script on the 7 maps in `public/demo/` (send `Round9/audit/EXISTING.csv`).
**3.2** For each of the 7, a one-page `Round9/existing/<id>.md`: the real shelters the game can use (name, OSM id, type), any shelter that is not a real shelter (a private office), any "road" that is really a footpath, steps, stairs or private drive, any bridge or ford that should block when flooded, and the 5 streets a player most likely drives.
**3.3** Re-verify the 7 flood curves: `Round9/flood-curves/verify.mjs` (Node 20, built-in fetch) re-downloads each `public/demo/<id>.flood.json` source and checks the stored points still match within 2 percent; print PASS/FAIL per town; send one run as `VERIFY-OUTPUT.txt`. Fix dead URLs.
**3.4** Check every number in the 7 blurbs and flood-curve notes against official sources: `Round9/BLURB-CHECK.md` (claim, verdict, correction, URL).

---------------------------------------------------------------------
## PART 4: Offline place search that is actually good (2 hours)
Your Round 8 `search.json` is a name index. Make it good enough for a person typing with no internet.
**4.1** Grow the index to about 400 places (big cities worldwide, plus every town you baked) in the shape of your `index.json` entries, adding `alt` names in all game languages (Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Urdu, Spanish, plus the local language). Total under 250 KB. Sources: GeoNames (CC BY 4.0), Natural Earth, Wikidata (CC0). Credit text in `Round9/places/CREDITS.md`.
**4.2** `Round9/places/SEARCH-TESTS.csv`: 80 searches a person might type ("chenai", "mumbay", "హైదరాబాద్", "new orleans", "Hobken", "johnstown pa", "17.38, 78.48") with the expected result and, for places we do not have, the expected friendly message. Medhansh will implement fuzzy search against your index and run your cases.
**4.3** `Round9/places/NOTES.md`: how you chose the places, what you left out, errors you found in OSM or GeoNames.

---------------------------------------------------------------------
## PART 5: Make generating a place from coordinates reliable (2 hours)
Players can type coordinates or an address and the game builds the place live from OpenStreetMap (Overpass). It sometimes fails or is slow.
**5.1 Reliability test.** `Round9/generation/test-places.mjs` (Node 20, built-in fetch) asks the same Overpass queries the game uses (`src/data/overpass.ts`) for 100 coordinates you choose (30 big cities, 30 small towns, 20 villages, 10 coasts or islands, 10 empty places such as desert or ocean) and records seconds, HTTP status, bytes, roads, buildings, water features and which mirror answered. Run it twice (normal time and evening). Send `RESULTS.csv` and `RESULTS.md` (success rate, median and 95th-percentile seconds, slowest 10, failures and why).
**5.2 Mirrors.** `Round9/generation/MIRRORS.md`: every public Overpass mirror (overpass-api.de, overpass.private.coffee, kumi.systems, maps.mail.ru, others), usage policy, rate limit, whether browsers on another website may call it (CORS). Recommend an ordered list with timeouts.
**5.3 Smaller queries.** Test a cheaper query for a smaller box (for example 700 m by 700 m) on 10 places: time and size saved, exact query text in `SMALLER-QUERY.md`.
**5.4 Bad places.** For the 10 empty or odd places, write the plain-English sentence the game should show instead of an error: `FRIENDLY-ERRORS.md`.

---------------------------------------------------------------------
## PART 6: Realism data (only when Parts 1 to 5 are done)
**6.1** `Round9/realism/HEIGHTS.csv`: per town (7 shipped, 5 new), how many buildings have `height` or `building:levels`, the range, how many tall buildings lack a height, and a fallback rule by building type with a source.
**6.2** `Round9/realism/ROADS.csv`: roads by `highway`, `surface`, `lanes`, `maxspeed`, `oneway`, `bridge`, `tunnel`, `ford` per town; list oddities that would surprise a driver (one-way against the flow, a dead end with the only shelter behind it).
**6.3** `Round9/realism/RAINFALL.csv`: `id, event, mm, hours, source, checked` for the 7 shipped and the new towns (IMD, NOAA, Met Office, BoM, DWD, AEMET...). The game will show these on the loading screen.
**6.4** `Round9/realism/MARKS.csv`: real flood marks (plaques, gauge peaks): `id, description, metresAboveNormal, source`. Only checkable marks.

---------------------------------------------------------------------
## PART 7: Tests that stay in the repo (2 hours)
From your Round 8 Playwright work, keep these three and send them as files Medhansh can drop into `tests/`:
**7.1** `tests/offline-server.spec` for the Windows launcher: serves HTML, JS with the right type, 404 for a missing file, range requests for audio, refuses `..` paths, survives a client that disconnects mid-download, handles 50 parallel requests. Run it against **Windows PowerShell 5.1** if you can borrow a Windows computer (the game's launcher is `launcher/serve.ps1`, built into the release); say clearly if you only tested PowerShell 7 on Linux.
**7.2** `tests/data-quality.spec`: runs your acceptance rules on every bundle in `public/demo/` and `public/places/` and fails with the town name.
**7.3** `tests/flood-curves.spec`: every curve has increasing minutes, levels from 0 to 1, a reachable source URL format, and a notes field that says measured or reconstructed.

---------------------------------------------------------------------
## What Medhansh does with your files
He loads your towns the same way as today (`public/demo/index.json` plus bundle files, and the gzip maps through a new loader), runs the Easy-mode bot on every new town to prove a person can finish it, and sends back the list that failed so you can re-bake.

## Delivery rules
- Folder layout exactly as above.
- `Round9/README.md` status of every task; a failed or skipped task written down clearly is worth more than a fake pass.
- `Round9/LICENCES-DATA.md`; keep every script; no API keys in any file.
- Be kind to public servers: at least 5 seconds between Overpass requests, check the status page, stop if rate limited.
