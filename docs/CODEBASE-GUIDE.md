# Evac codebase guide (read this before you present)

Stack in one line: **React + TypeScript + Vite** for the app, **three.js** for 3D, **Supabase** (Postgres + Auth) for scores and accounts, **OpenStreetMap** for the maps, **Vercel** for hosting, **vitest** for tests (201 tests in 17 files).

## 1. The whole thing in 30 seconds
1. A **place** comes in: either one of 7 pre-saved real towns (JSON files in `public/demo/`) or any address/coordinates the player types (downloaded live from OpenStreetMap).
2. That data is turned into a **Bundle** (roads, buildings, water, terrain heights, shelters).
3. The Bundle is turned into a **World** (a road graph the car can drive on, buildings, a flood model).
4. The **drive** simulation runs on the World: the car moves along roads, water rises, you rescue a person and reach a shelter.
5. In **Easy mode** an autopilot (`assist.ts`) steers; the player only decides when to go and stop.
6. A **score** is calculated, saved in **Supabase**, and a printable **evacuation plan** is generated.
7. Everything can run **offline** (a launcher serves the built files from your own computer).

```
address / coordinates ─► search.ts ─► OpenStreetMap + terrain tiles ─► Bundle ─┐
saved town JSON (public/demo) ─────────────────────────────────────────────────┤
                                                                               ▼
                         world/build.ts + world/setup.ts ─► World (road graph, buildings, flood model)
                                                                               ▼
        game/drive.ts (physics, flood, missions) ◄── game/assist.ts (Easy autopilot) ◄── player GO/STOP
                                                                               ▼
              render/scene.ts (three.js 3D)  +  ui/DriveScreen.tsx + EasyHud.tsx (what you see)
                                                                               ▼
        game/scoring.ts ─► highScores / supabaseScores ─► Supabase table     game/plan.ts ─► printable plan
```

## 2. Folder map: what lives where
**Top level**
- `index.html`, `vite.config.ts`, `package.json`: app entry and build settings. `npm run build` = typecheck (`tsc`) + Vite build + `scripts/warm-list.mjs` (writes the list of files the offline cache should download).
- `public/`: files shipped as they are: `demo/` (the 7 towns + their flood curves `*.flood.json`), `models/` (3D car, houses, people as .glb), `audio/` (sounds, `audio/voice/` spoken clips), `thumbs/` (town pictures), `locales/simple/` (10 translations), `art/` (illustrations), `sw.js` (service worker for offline).
- `scripts/`: `bake.ts` (downloads a town from OpenStreetMap and saves it as a JSON bundle under 4 MB), `flood-curves/` (builds real flood-level curves from gauge data), `warm-list.mjs`, `make-release.mjs` (builds the offline zip).
- `launcher/`: the offline launcher. `start.bat` runs `serve.ps1` (PowerShell compiles a tiny C# web server using the .NET that ships with Windows), falls back to `serve-lite.ps1` (plain PowerShell), then `serve.mjs` (Node). `start.command` is for Mac/Linux.
- `supabase/`: `schema.sql` (the `scores` table and its rules) and `accounts.sql` (the `profiles` table, guest rules).
- `docs/`: guides, friend reports, this file. `handoff/`: work packs for the friends.

**`src/` (the game)**
- `main.tsx`: starts the app. `App.tsx`: the **screen state machine**: start (Home) → loading → bag → drive → plan (results). It owns the wallet, the account, and calls everything else.
- `contracts.ts`: the shared types (`Bundle`, `World`-related shapes, `Wallet`, `PlanData`). Everyone codes against these.
- `data/`: getting map data. `geocode.ts` (address → coordinates via OpenStreetMap's Nominatim), `osmApi.ts` (streets from the main OSM API, called directly from the browser), `overpass.ts` (fallback map service), `terrain.ts` (elevation from Mapzen terrain tiles, decoded from PNG), `bundle.ts` (assembles all of it into a Bundle and checks it), `weather.ts` (live weather line from Open-Meteo), `offlineSearch.ts` (search among the saved towns with no internet).
- `world/`: pure logic, no DOM, no three.js (so it is unit-tested in Node). `build.ts` (Bundle → World: road graph, buildings, water, shelters; drops buildings that sit on roads), `setup.ts` (makes any real map **fair to play**: reachable shelter, start point, flood timing), `flood.ts` (the flood model), `route.ts` (route finding), `geo.ts` (lat/lon to metres), `synthetic.ts` (the generated Practice valley), `propsPlan.ts` (where trees, lights, cars go).
- `game/`: the rules. `drive.ts` (the simulation step), `assist.ts` (Easy-mode autopilot), `scoring.ts`, `plan.ts` (builds the evacuation plan), `wallet.ts` + `shopItems.ts` (coins, shop, skins), `bagItems.ts` (the 15 go-bag items), `highScores.ts` (add/rename/delete interface + local storage), `supabaseScores.ts` (the Supabase version), `sound.ts`.
- `render/`: three.js. `scene.ts` (the 3D neighbourhood), `buildings.ts`, `props.ts`, `townModels.ts`, `realism.ts` (water, sky, rain, lighting; all procedural).
- `ui/`: `DriveScreen.tsx` (mounts the 3D view, runs the game loop, handles keys, pause menu), `EasyHud.tsx` (the big GO/STOP buttons, arrow, hints, captions), `WaterLine.tsx` (the calm wave on Home), `useModalFocus.ts` (keeps keyboard focus inside dialogs).
- `screens/`: the pages: `Home.tsx`, `EasyBag.tsx`/`GoBag.tsx` (packing), `Scores.tsx`, `Account.tsx`, `Shop.tsx`, `HowTo.tsx`, `A11yPanel.tsx` (Comfort settings), `PlanPage.tsx` (printable plan).
- `auth/`: `client.ts` (creates the Supabase client only when needed), `auth.ts` (sign in: email+password, emailed link, guest), `profile.ts` (saves coins/best scores to the `profiles` table and merges them when you sign in).
- `a11y/`: `settings.ts` (text size, contrast, calm screen, theme, Easy/Standard defaults), `i18n.ts` + `en.json` (translations), `voice.ts` (recorded clips + browser speech + captions), `easyText.ts`, `cues.ts` (sound cues), `easy.css` (Easy-mode and accessibility styles).
- `app/`: `search.ts` (address/coordinates to Bundle, with retry), `coordinates.ts` (reads coordinates in many formats), `offlineCache.ts` (registers the service worker), `network.ts` (online/offline).

## 3. The big ideas, explained so you can answer anything

**A. The Bundle (the map in one file).** `Bundle` = name, centre, bounding box, the raw OpenStreetMap elements (roads, buildings, water, shelters), an elevation grid and the source. The saved towns are baked Bundles; live addresses produce the same shape, so the game treats both the same way.

**B. Turning a map into a playable world (`world/`).** Roads become a **graph** (nodes at junctions, edges for road pieces). Buildings are drawn, but any building that overlaps a road lane is dropped (`LANE_CLEARANCE`), so cars never drive through houses. `setup.ts` makes it fair: it picks a start, makes sure a shelter is reachable, and scales the flood timing so the game is neither impossible nor trivial.

**C. The flood (`world/flood.ts`).** "Priority flood": for every cell of the terrain grid we precompute the **lowest water height at which water from a river or sea could reach it** (the minimum over all paths of the highest ground on the path). Then, at any moment, a cell is flooded if the current water level is above its arrival level. So water follows the real terrain and only reaches places that are connected to the water, not isolated low spots. The water **level over time** follows a curve built from real gauge or tide data for that disaster (`public/demo/<town>.flood.json`, from NOAA/USGS and others; Johnstown 1889 is reconstructed because no gauge existed).

**D. The drive (`game/drive.ts`).** It is a **pure function**: `stepDrive(world, state, input, dt)` returns the new state. No DOM, no 3D inside, so it is easy to test. The car is "on rails" on the road graph (arcade steering: you choose turns at junctions). Each step: move the car, rise the water, apply damage if the car is in deep water, check pickups (a person appears; stop next to them), check shelters, check the end conditions.

**E. Easy mode autopilot (`game/assist.ts`).** The player only presses GO and STOP. The autopilot: (1) **plans a route** that avoids water at the time the car will arrive, (2) **steers** with pure pursuit (aim at a point a bit ahead on the path), (3) sets a **speed**: slows for corners, water, pickups and shelters, (4) **avoids obstacles** by looking ahead with the car's real collision test, (5) **un-sticks** itself (reverses) if it stops making progress. Easy mode also changes the rules: damage is gentler, deadlines are longer, speed is capped, and the flood clock runs slower. Tests run a bot that holds only GO through all 7 towns and checks that it reaches a shelter without crashing.

**F. Scoring (`game/scoring.ts`).** The score is built from named parts so the results screen can show where every point came from: distance driven, reaching a shelter, people rescued, go-bag choices (what you packed), and car condition. Easy and Standard have **separate leaderboards** (the cars are driven differently), so there is no hidden multiplier.

**G. High scores and the database (`highScores.ts`, `supabaseScores.ts`, `supabase/`).** The screens only talk to a `ScoreRepository` interface (list, add, rename, delete). One implementation uses browser storage (works offline); the other uses Supabase over plain `fetch`. The Supabase **anon key is public by design**; safety comes from **row-level security** rules in the database: anyone can read scores; guests can add scores and change/delete only their own; signed-in players only their own; the name can be changed but not the score. If Supabase is unreachable the game falls back to local storage.

**H. Accounts (`auth/`).** Three ways in, all via Supabase Auth: email + password, an emailed sign-in link, or **guest** (Supabase "anonymous sign-in"). A signed-in player's coins, shop items and best scores are saved in a `profiles` table; when you sign in the local and saved copies are **merged** so nothing is lost. A guest can later add an email to keep the same progress. Playing without signing in still works.

**I. Offline (`launcher/`, `public/sw.js`, `app/offlineCache.ts`).** Two ways: (1) the **zip**: a tiny local web server (built from PowerShell and C# that Windows already has; Node or Python on Mac) serves the built game from your own computer, so no internet is needed; (2) the **hosted site** registers a **service worker** that saves the page and files after the first visit (a list in `warm.json` is downloaded in the background), so it also reloads offline. Only searching a new address, live weather, sign-in and shared scores need the internet.

**J. Accessibility (`a11y/`, `easy.css`).** Easy mode: big buttons, the car steers itself, spoken help (recorded clips plus the browser's voices) with on-screen captions for everything, no timer while packing, large text. Settings: text size up to 175%, high contrast, calm screen (no motion), light/dark. 10 languages (drafts), right-to-left for Urdu. Dialogs trap keyboard focus; everything works with the keyboard.

**K. Performance choices (`render/scene.ts`).** All buildings are **one merged mesh**, all roads one mesh, the water one shader mesh, no post-processing, pixel ratio capped: so it runs on school laptops with integrated graphics.

## 4. How the code is tested
`npm test` (vitest): world building, flood model, the drive, the Easy autopilot on every town, scoring, high scores, the Supabase adapter (with a fake `fetch`), auth, coordinates parsing, translations, and a test that **nothing the game needs loads from the internet** except the allowed map services. 201 tests, about 25 seconds.

## 5. Likely questions and honest answers
1. **How do you get the map?** From OpenStreetMap: Nominatim finds the place, the OSM map API (or Overpass as backup) returns roads, buildings and water; elevation comes from Mapzen terrain tiles. 7 towns are saved in the game so they work offline.
2. **How is the flood simulated?** Priority-flood on the terrain grid (see C) driven by a real gauge-based curve over time. It is a game model, not a hydraulic engineering simulation, and we say so.
3. **Is the flood data real?** The water-level curves come from public gauge/tide records (NOAA, USGS and others); Johnstown 1889 is a reconstruction. Each curve file lists its source.
4. **How does Easy mode steer?** Autopilot: flood-aware route, pure pursuit, speed control, look-ahead obstacle avoidance, un-stick. The player decides only when to go and stop.
5. **Is Easy mode still a game?** Yes: you still choose when to go, when to stop, what to pack, and you score points. It lowers the physical skill needed, not the goal.
6. **How is the score calculated?** From named parts (see F); the results screen shows each one.
7. **Can someone cheat the leaderboard?** The game runs in the browser, so a determined person could send a fake score. Database rules block other people's rows and edits to scores; we do not claim it is cheat-proof.
8. **Why Supabase?** The brief asked for it: Postgres, Auth and row-level security with a REST API. We use it for scores (add, rename, delete) and accounts.
9. **Is the Supabase key a secret?** The anon key is meant to be public. The real protection is row-level security. The secret service key is never in the game.
10. **What data do you store?** Email (accounts only), display name, coins/shop items, best scores, run count, and score rows. Guest play stores no email.
11. **What happens with no internet?** The saved towns, driving, shop, bag and local scores all work; the game says what needs the internet (search, weather, sign-in, shared scores).
12. **What if Supabase is down?** The score list/save falls back to local storage; the game keeps working.
13. **How does the offline zip work without installing anything?** On Windows, `start.bat` runs PowerShell, which compiles a small C# web server with the built-in .NET, serves the game on localhost and opens the browser. Mac/Linux use Node or Python.
14. **How do you stop cars driving through buildings?** Buildings that overlap a road lane are removed when the world is built, and the autopilot looks ahead using the car's real collision test.
15. **What if a place has no shelter or no road?** `setup.ts` checks the map is playable; otherwise the game shows a plain message and suggests a saved town.
16. **Why does the map sometimes fail?** Live building depends on free public servers (OpenStreetMap, Nominatim). We retry once and show a clear message; saved towns never depend on them.
17. **How big is the download and why?** About 16 MB: the 7 town files (the biggest), 3D models and sounds. The page itself loads fast; the 3D scene loads when you start a drive.
18. **How did you test with older people?** We built a full session kit (script, observation sheet, questionnaire) and automated tests; **real sessions with older adults are planned, not yet done**. Say this plainly.
19. **Which parts did AI write?** AI tools helped write much of the code and some art and text; the team set the requirements, designed the experience, tested it and reviewed it. Say it plainly.
20. **What would you build next?** Native-speaker review of translations, sessions with older players, more real towns, a better English voice, and the Safari/VoiceOver pass.
21. **How is the 3D kept fast?** Merged meshes (one draw call for all buildings), one water shader, capped pixel ratio, no post-processing.
22. **What are the main risks you know about?** Free map servers can be slow; translations unreviewed; not tested on Safari/Mac or with real older players.

## 6. One-minute cheat sheet per speaker
- **Speaker 1 (idea and data):** the 31% statistic, real towns, where the map comes from (A, B).
- **Speaker 2 (the game):** drive, flood, rescue, shelter, plan (C, D) and the Easy-mode autopilot (E).
- **Speaker 3 (backend):** scoring, Supabase table and rules, accounts and guest (F, G, H).
- **Speaker 4 (reach):** accessibility, offline zip, tests, honest limits (I, J, section 4, question 22).
