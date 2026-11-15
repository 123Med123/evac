# Evac

**Your real neighbourhood. A real flood. Minutes to get out.**

Evac builds the streets you actually live on in 3D from OpenStreetMap and floods them using real terrain elevation. You pack a go-bag against the clock, then drive out while roads go under, picking up a neighbour who has no car. At the end you get a **printable evacuation plan for your real address**: the safest route, an alternate, the nearest dry shelter and a family meeting point.

## Run it

```bash
npm install
npm run dev        # http://localhost:5180
npm test           # flood model, road graph, routing, fairness calibration, driving
npm run build      # static site in dist/
```

**Controls:**
- `↑`/`W` go, `↓`/`S` brake or reverse
- Hold `←`/`→` to choose the turn at the next junction
- `Space` turns around
- `P` toggles the autopilot (hands-free demo)

**Practice valley** is a generated river town that works with no internet. Demo towns appear automatically when `public/demo/index.json` exists.

## How it works

`address → OpenStreetMap streets, buildings and water + terrain tiles → road graph → priority-flood model → fairness calibration → 3D drive → plan`

- **Flood model** (`src/world/flood.ts`): a priority flood computes, for every terrain cell, the water height at which the river first reaches it. Low streets fill first. A low street behind a ridge stays dry until the ridge is topped, and then floods suddenly. That's what makes real flash floods deadly.
- **When each road closes** (`src/world/build.ts`): a road is impassable once water on it is deeper than 30 cm (about one foot). That's roughly the depth at which moving water can carry away most cars, per the National Weather Service.
- **Fairness on any map** (`src/world/setup.ts`):
  - It picks the most severe flood, up to an 8 m rise, that still gives at least 45 seconds to get out.
  - The neighbour is always someone you can rescue if you leave promptly.
  - Packing too long means you start cut off, never already drowned.
- **Time-aware routing** (`src/world/route.ts`): an earliest-arrival Dijkstra that only uses a road if you finish driving it before it floods. It powers the safest route, the alternate and the autopilot.
- **3D** (`src/render/scene.ts`): plain three.js. All buildings are one merged mesh, roads are one mesh, and flood water is a single shader mesh driven by the arrival levels. There's no post-processing, so it runs on integrated laptop GPUs.

## Easy mode (accessibility)

Easy mode is an extra way to play for people who find the standard game fast or fiddly (we designed it with a 60-year-old player in mind). The standard game is unchanged: pick either on the start screen.

- The car steers itself along a road that is safe from the water; you only choose **when to go and when to stop** (Space or Up arrow, or the big green GO button; Down arrow or the red STOP button).
- Plain-language screen: one big arrow, one short sentence, large buttons, no jargon.
- **Spoken help** uses the voices already on the computer (works offline); every spoken line is also on screen.
- Start screen: a quiet, Apple-style page (one headline, an Easy/Standard switch, one search box, a swipeable row of real towns). Comfort settings: text size, high contrast, calm screen (no motion or flashing), dark or light screen (it never switches by itself), optionally let the car drive itself.
- Gentler rules: slower top speed, more time for rescues, the flood arrives more slowly, crashes and water do less damage, and the go-bag has no timer.
- Keys: Space/Up go, Down stop, Esc pause, H help, M mute, V voice on/off, + and - text size.
- **Ending a run:** a run used to end only when the car was wrecked. Now the player can choose **Finish and see my score** (in the pause menu in both modes, and as a button on the screen once a shelter has been reached). That opens the results, the score breakdown and **Save score** (found by testing the save flow end to end). In Easy mode, if the next person's road is already under water, the screen says "You are safe at the shelter" and offers Finish.

## Runs with no internet

Playing needs nothing from the internet: the seven flood towns, the practice valley, sounds, models, fonts and the high-score table are all inside the game. Only searching a brand-new address or coordinates, and the live weather line, need a connection (and they switch themselves off when you are offline).

```bash
npm run release        # builds the game and assembles release/evac-offline/
```

Zip `release/evac-offline` and hand it over. **On Windows nothing needs installing:** double-click `start.bat`. It runs `serve.ps1` with the Windows PowerShell that ships with Windows 10/11, which compiles a tiny web server with the built-in .NET Framework and opens the game in the browser (tested from a fresh extraction with Node.js removed from PATH and a Chrome whose DNS only resolves localhost: 225 requests, all to localhost, none failed). If PowerShell is blocked it falls back to Node.js when installed. On Mac/Linux run `sh start.command` (uses Node.js or Python 3 if present; not tested on those systems). It serves the game on http://localhost:5180 with no internet. `npm run offline` does the same from this source folder after `npm run build`. A test (`src/offline.test.ts`) guards that nothing the game needs loads from the internet.

## Languages, voice and credits for Easy mode

Easy mode can be switched to Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Urdu or Spanish (Comfort settings, Language). The text lives in public/locales/simple/ (one flat JSON file per language, all with the same keys as English). **These translations are drafts that native speakers have not yet reviewed**; the settings screen says so, and the safety lines (floodwater, slow down, car health) should be checked first. Urdu switches the page to right-to-left. Every spoken line also appears as a caption.

Spoken help uses 25 recorded English clips (public/audio/voice/en, listed in manifest.json); other languages use the computer's own voices. Credits: English clips were synthesised with the SLT voice of CMU Flite (permissive licence, see https://github.com/festvox/flite/blob/master/COPYING); fonts are Atkinson Hyperlegible Next and Noto Sans (SIL Open Font Licence 1.1, licence files in src/a11y/fonts); sound cues, illustrations and thumbnails are original Evac work (cues are CC0); map data (c) OpenStreetMap contributors, elevation from Mapzen Terrain Tiles.

## Score and high scores

`src/game/scoring.ts` turns a run into named parts (distance, reaching a shelter, people rescued, go-bag choices, car condition, crashes) and the results screen shows each one. Scores are saved on the results screen with a name, and the **High scores** table (per mode) lets you rename or delete an entry.

Storage sits behind one interface, `ScoreRepository` in `src/game/highScores.ts` (`list`, `add`, `update`, `remove`). With no setup it keeps scores in this browser.

### Supabase database and accounts

The live project is wired up (table `scores`, table `profiles`, Auth). To set up your own:

1. In Supabase run `supabase/schema.sql`, then `supabase/accounts.sql` (SQL Editor, or `npx supabase db query --remote=<ref> -f <file>`). The second file is additive: it gives `scores` an optional `user_id` and adds a `profiles` table; no existing column changes.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the anon key, never the service_role key). Restart `npm run dev`.
3. In Authentication settings turn on anonymous sign-ins (for guests) and set the site URL and redirect URLs to where the game runs.

**Three ways to sign in** (all Supabase Auth): email and password (with forgot-password), an emailed magic link, and a guest account that can later be upgraded with an email. Playing without signing in still works.

**Saved per player:** coins, shop items and skin, best score in each mode and the number of drives (`profiles`), plus every score they set (`scores.user_id`). Signing in merges this computer's wallet with the saved one (larger coins and best score win, all items kept), so nothing is lost. The home page shows the signed-in player's progress and the high-score table has a My scores tab.

**Rules (row-level security):** anyone can read scores; guests can add scores and rename or delete only guest scores; signed-in players can add scores as themselves and rename or delete only their own; a profile can only be read and changed by its owner. If Supabase is unreachable the game falls back to this browser, so it keeps working offline.

## Build a place from coordinates

The address box also accepts coordinates (`17.385, 78.487`, `17.385 N 78.487 E`) or a pasted OpenStreetMap or Google Maps link; the map is built around that exact point.

## Team split

| Part | Owner | Contract |
|---|---|---|
| World, flood, routing, driving, 3D, integration | Core | `src/contracts.ts` |
| Go-bag screen, printable plan page | Friend A (`handoff/FRIEND-A-screens.md`) | `BagItem`, `PlanData` |
| Geocoding, OSM and terrain pipeline, demo towns, pitch facts | Friend B (`handoff/FRIEND-B-data.md`) | `Bundle` |

The files in `src/screens/` and `src/game/bagItems.ts` are working stand-ins until Friend A's versions arrive. Live address search plugs in at `src/app/search.ts`.

## Credits

Map data © OpenStreetMap contributors (ODbL). Elevation: Mapzen Terrain Tiles via AWS Open Data. Go-bag essentials follow Ready.gov.
