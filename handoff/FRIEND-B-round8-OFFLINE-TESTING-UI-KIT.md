# Friend B, round 8: OFFLINE DATA + PACKAGING + AUTOMATED TESTS + REACT BITS UI KIT + OLD-COMPUTER PERFORMANCE (a HUGE chunk: use all your usage)

**This pack comes BEFORE round 7 (realism engine).** The judges added new requirements. Do this first; round 7 afterwards. **You do NOT do the Supabase database: the owner is doing that.**

## What the judges now require
**Junior category:** (1) an **accessibility mode that works for a 60-year-old** (added next to the current game; the current game is not replaced), (2) the game must **run locally from the coder's desktop with NO internet**.
**Senior category:** everything above plus a **high score calculation** and a **Supabase database with add / modify / delete** (owner does this).
**Also:** the start screen looks "heavily vibe coded": it is being redesigned with **React Bits** animated components.

Claude and the owner write the accessible mode, scoring and Supabase code. **You build everything that makes it work offline, proves it works, and gives the UI its components.**

## How to work
- Unzip `Evac-Game-Source-Latest.zip`, `npm install`, `npm run dev`, open http://localhost:5180. Keep `npx tsc --noEmit -p .` and `npx vitest run` green.
- **Vibe-code with ChatGPT, one feature per message**; paste the files involved and error messages.
- You may add npm packages; **pin exact versions** (no `latest`, no carets); every dependency must be **bundled into the build** (nothing loaded from a CDN at run time).
- Send in **batches**, in the priority order at the bottom, each as a zip of changed/new files in the same folder layout plus `CHANGES.md`.

---

## PART 1: Offline place data: "type any place, no internet" (about 5 hours)
Today the live address search needs internet (a geocoder, map data and terrain from public servers). Offline we can only offer **places baked in advance**. Build a big pack of them and an offline search over it.
1. **Bake 60 places**, **25 in India** (Mumbai, Delhi, Bengaluru, Hyderabad, Chennai, Kolkata, Pune, Ahmedabad, Jaipur, Lucknow, Surat, Kanpur, Nagpur, Patna, Indore, Bhopal, Visakhapatnam, Vijayawada, Coimbatore, Kochi, Thiruvananthapuram, Guwahati, Bhubaneswar, Chandigarh, Dehradun) and **35 elsewhere** (a spread over US, UK, Europe, South-East Asia, Africa, South America, Australia). Use the pipeline in `src/data/` and `scripts/bake.ts` (the data kit you used before; it lives in the repo). Radius about 500 m around a busy central point; **skip places with fewer than 60 mapped buildings or 30 mapped roads** and replace them.
2. **Compress:** save each as **`public/places/<id>.json.gz`** (gzip, level 9). Target **under 150 KB each**, total **under 12 MB**. The browser reads them with `DecompressionStream('gzip')` (works offline). Verify the gunzipped JSON passes the existing `validateBundle`.
3. **Gazetteer:** `public/places/index.json`: `[{ "id", "name", "country" (ISO-2), "state", "lat", "lon", "aliases": ["Bombay", ...], "file": "places/<id>.json.gz", "blurb" (one factual sentence with source URL where it is a known flood place, otherwise "" ), "thumb": "thumbs/<id>.webp" (optional) }]`. Include **aliases and local-language names** (Hindi/Telugu/Tamil/Bengali/Gujarati/Marathi/Kannada/Malayalam/Urdu spellings, old names, abbreviations) so "Bombay", "बॉम्बे", "Hyd" find the right place.
4. **Offline autocomplete data:** a compact `public/places/search.json` for **about 3,000 well-known localities and landmarks** (neighbourhood names, stations, famous lakes, airports) each mapped to the **nearest baked place** with the distance in km (only keep matches within 10 km). Source: **OpenStreetMap names (ODbL)** or **GeoNames (CC-BY 4.0)**; credit them in `public/places/CREDITS.md`. Keep under 800 KB (gzip it too if needed: `search.json.gz`).
5. **Write the search function** `src/data/offlineSearch.ts` (with tests): `searchOffline(query: string): Hit[]` doing case-insensitive, accent-insensitive, **prefix + fuzzy** matching (typo tolerant, edit distance 1-2) over names, aliases and the localities list, ranked by exactness then population/importance; returns `{ placeId, label, note }` where `note` says "about 3 km from the centre of Hyderabad". No dependencies unless tiny (you may write a small trie/Levenshtein yourself).
6. **A loader** `src/data/placesLoader.ts`: `loadPlace(id): Promise<Bundle>` fetching the `.json.gz`, decompressing with `DecompressionStream` (with a clean fallback message for old browsers), validating, caching in memory.
7. **A polished bake tool** `scripts/bake-place.mjs` (Node 20, no extra libraries): `node scripts/bake-place.mjs "Place name, Country" --id my-id --out public/places` that geocodes, fetches map and terrain (retrying across mirrors with polite delays), validates, gzips, and **adds itself to `index.json`**, so the owner can add more places **while online** before packaging. Document in `docs/BAKE-A-PLACE.md`.
**Acceptance:** with Wi-Fi off, typing "Hussain" or "Bombay" or "Vijayawada station" offers a place; choosing it builds a playable town.

## PART 2: Offline audit: remove every internet dependency (about 3 hours)
1. Run the game (production build, `npm run build` then `npx vite preview`) in Chrome with **DevTools > Network > Offline** ticked AND with the **network physically disconnected**. Walk through every screen in the current game. **List every request that fails or tries to leave the machine** (fonts, geocoder, OpenStreetMap API, Overpass, terrain tiles, Open-Meteo, favicon, analytics, source maps, anything). Save screenshots.
2. **Report** `OFFLINE-AUDIT.md`: each external call, where it is in the code, whether it is needed, and the **proposed offline behaviour**:
   - Live address search: when `navigator.onLine` is false or the first request fails fast, **switch to the offline place finder** (Part 1) and show a friendly banner.
   - Weather line: skip silently offline.
   - Fonts: must come from local files (check `@fontsource` packages are bundled, no Google Fonts).
3. **Fix the small ones yourself** (new `src/app/network.ts`: `isOnline()`, `onNetworkChange(cb)`, `fetchWithTimeout(url, ms)`, a **connectivity probe** that does NOT call the internet, just checks `navigator.onLine` plus a failed-request counter). Add tests.
4. **Search the source** for any `http://` / `https://` string used at run time (grep) and justify each.
5. **Service worker (optional but valuable):** a tiny hand-written service worker that precaches the build (so the app is installable and works offline even from a normal web host). Must not break the local launcher; document the cache version and how to update it.

## PART 3: The one-click local launcher and a single-file desktop build (about 5 hours)
The judges will **download the files and run them on a desktop with no internet**.
1. **Tiny zero-dependency static server** `launcher/serve.mjs` (Node 20 built-ins only: `http`, `fs`, `path`, `zlib`): serves the `dist` folder, correct MIME types (`.glb` = `model/gltf-binary`, `.json`, `.ogg`, `.webp`, `.woff2`, `.wasm`), supports **range requests**, `Cache-Control: no-cache`, **SPA fallback**, picks a **free port** (start at 5173, try up to 50), **opens the default browser** (Windows `start`, Mac `open`, Linux `xdg-open`), prints a friendly message ("Evac is running at http://localhost:5173. Close this window to stop."), and exits cleanly on Ctrl+C.
2. **Launch scripts** that need **no Node installed**:
   - **Bundle a portable Node** next to the app: download the official **Node 20 LTS** zip/tarball for **Windows x64**, **macOS arm64/x64** and **Linux x64** into `launcher/node/<os>-<arch>/` (check the licence, MIT, include `LICENSE`), and write `start-windows.bat`, `start-mac.command`, `start-linux.sh` that run `serve.mjs` with that Node. Keep the whole package **under 150 MB** (the portable Node for one platform is about 30-40 MB; produce **separate zips per platform**: `Evac-Windows.zip`, `Evac-Mac.zip`, `Evac-Linux.zip`, plus an **all-in-one** if under 200 MB).
   - **Alternative without a bundled Node:** if the person already has Node 18+, `npx` is not needed: `node launcher/serve.mjs` works.
   - Make the scripts handle spaces in paths, a **port already in use**, and a missing browser (print the URL).
   - Mac: `chmod +x`; document the Gatekeeper right-click > Open step. Windows: document the SmartScreen "More info > Run anyway" step.
3. **A true single executable (stretch, impressive):** try **Node SEA** (single executable applications) or **`pkg`/`nexe`** or **Tauri/Electron/Neutralinojs** to produce **`Evac.exe`** (Windows) and a macOS app that contain the server and the build and open a window, so the judges **just double-click one file**. Report what worked, the size and the antivirus behaviour. If Electron: use `electron-builder` with `portable` target; disable the network (no remote content), set a strict CSP.
4. **Content-Security-Policy** meta tag in `index.html` that allows only `self` (plus `data:` and `blob:` for images/workers) and **forbids external hosts**, with a test that proves the built app makes no external request in its first 30 seconds.
5. **Documentation:** `RUN-LOCALLY.md` (3 steps with screenshots; Windows, Mac, Linux), `TROUBLESHOOTING.md`, and a `README-RUN.txt` plain-text version.
6. **Build reproducibility:** `npm run package` script (Node, cross-platform) that builds the app, copies `dist`, `launcher`, portable Node, docs and the places pack into `release/` and zips it. Print the final sizes and a SHA-256 for each zip.

## PART 4: End-to-end tests with Playwright, including OFFLINE (about 5 hours)
We currently test by hand. Build a **real automated suite** so every change is checked.
1. Add **`@playwright/test`** (pinned) and `playwright.config.ts` (Chromium; optional Firefox and WebKit projects), start the built app with `launcher/serve.mjs`.
2. **Tests** (`e2e/*.spec.ts`), each with screenshots on failure:
   - **Standard flow:** start > pick a town > pack an item > leave > drive (hold ArrowUp) > pause (Esc) > resume > mute (M) > crash to game over (script it: reverse + throttle cycles) > results > plan shows the right emergency number > shop buy/sell > play again. Use **frame stepping**: expose a test hook `window.__evacTest?.advance(seconds)` ONLY when `?e2e=1` is in the URL (coordinate with Claude: you may add the hook in `DriveScreen.tsx`: it runs the sim faster than real time), so tests do not take minutes.
   - **Offline flow:** `context.setOffline(true)` then reload: the app must still load, the demo towns must work, the **offline place finder** must find "Bombay", and **no request goes to an external host** (assert with `page.on('request')` that every URL host is localhost).
   - **Accessible mode flow** (once Claude's mode exists; write the tests against the spec in `A11Y-SPEC.md` below and complete them when the build arrives).
   - **Keyboard-only test:** complete a game with Tab/Enter/Space/arrows only.
   - **Theme test:** the dark/light switch happens every 30 s (use fake timers or the test hook).
   - **Responsive test:** 1280x720, 1024x768, 800x600 and 390x844 (phone): nothing overflows, buttons stay clickable.
   - **Print test:** `page.pdf()` of the plan produces a 1-2 page A4 PDF containing the emergency numbers.
3. **GitHub Actions workflow** `.github/workflows/ci.yml`: install, typecheck, unit tests, build, Playwright (with browsers cached), upload the HTML report and screenshots. (It must also pass **without network** apart from the install step.)
4. **A11y automated checks:** add **`@axe-core/playwright`** and assert **zero serious/critical violations** on the start, bag, drive, results, plan, shop screens in both themes. List and fix the ones in the **UI kit** you build (Part 5); report the rest to the owner.
5. **Performance budget test:** the built app's initial JS under **1 MB gzipped**, time to interactive on the start screen under **3 s** on a throttled CPU (4x slowdown), total offline package size printed.

## PART 5: The React Bits UI kit (about 6 hours)
The start screen and menus will use animated components in the style of **React Bits** (reactbits.dev). **Every component must work offline, be bundled, and have a reduced-motion/accessible fallback.**
1. **Check the licence first.** Read React Bits' repository licence (github.com/DavidHDev/react-bits) and **write `UI-KIT-LICENCES.md`**. If a component's licence does not allow our use, **reimplement the idea yourself from scratch** (do not copy code you may not use). Prefer the **TypeScript + plain CSS** variants (not Tailwind), since our project does not use Tailwind.
2. **Build these in `src/ui/bits/`** (each a folder: `Name.tsx`, `Name.css`, a short `README` with props), TypeScript strict, no `any`, keyboard and screen-reader friendly (decorative animation is `aria-hidden`):
   - **Backgrounds:** `Aurora` (soft moving gradient, WebGL via `ogl` or pure CSS fallback), `Particles` (light, 60 fps on a weak laptop, pauses when the tab is hidden), `Noise` (grain overlay), `GridPulse` or `Beams` (subtle).
   - **Text:** `ShinyText`, `GradientText`, `SplitText` (per-letter reveal), `BlurText`, `CountUp` (animated numbers: used for scores), `DecryptedText` (use sparingly).
   - **Cards and buttons:** `SpotlightCard` (cursor-follow glow), `TiltedCard`, `StarBorder` (animated border button), `Magnet` (button that leans toward the cursor; **disabled in accessible mode**), `GlassCard`.
   - **Layout and flow:** `Stepper` (the how-to-play steps), `AnimatedList` (the leaderboard rows, with enter/exit animations for add/edit/delete), `FadeContent` (scroll reveal), `Dock` (the mode picker or settings), `Marquee` (optional, for town cards), `Skeleton` loaders.
3. **Every component accepts** `reducedMotion?: boolean` and also reads `prefers-reduced-motion`; when reduced, it renders the **final static state with no animation**. A global `MotionProvider` (context) exposes `motion: 'full' | 'reduced'` so the app's **Accessible mode forces reduced**.
4. **Theming:** all colours come from CSS variables (`--bits-bg`, `--bits-surface`, `--bits-text`, `--bits-accent`, ...) so Friend A's design tokens drop in (their `design/tokens.css`); works in dark, light and high-contrast.
5. **A demo page** `src/ui/bits/Demo.tsx` reachable at `/#/ui-kit` showing every component with a **Full / Reduced motion** toggle and a **High contrast** toggle. Add Playwright screenshots of each.
6. **Unit tests** (React Testing Library + vitest + jsdom, pinned) for: reduced motion renders static; keyboard focus works; `CountUp` ends on the exact value; `AnimatedList` add/remove; no console errors.
7. **Performance:** each component's cost on a throttled CPU; the whole kit must add **under 60 KB gzipped** (code-split `Aurora`/`Particles` so they load lazily). Document any new dependency (`ogl`, `motion`, `gsap`) with size and licence; prefer none or one.
8. **Do not wire them into the real screens**: Claude will do the integration. Provide a one-page `UI-KIT-USAGE.md` with copy-paste examples for each.

## PART 6: Performance on old computers (about 3 hours)
Older players often have older machines. The accessible mode must be smooth on one.
1. Build a **device profile test**: run the game with Chrome **CPU throttling 6x** and a **software renderer** (`--use-gl=swiftshader` or "disable GPU"). Record FPS, load time and memory for: start screen, a demo town, the drive, a dense town (Hussain Sagar, Hoboken).
2. **Optimise** (rendering and loading only; do not change gameplay): lazy-load models and audio per town, reduce shadow/material cost, lower the default pixel ratio, cap the number of instanced props by quality, texture compression if any, avoid layout thrash in the HUD (it re-renders every 100 ms: memoise), reduce `JSON.parse` stalls (parse the town in a worker if it helps), and avoid long tasks over 50 ms (use the Performance panel).
3. Add a **"Light graphics" quality preset** (`?quality=low` and a setting) that **turns off** props, shadows, fancy water and post effects but keeps the game readable. **Accessible mode will default to it on slow machines.** Auto-detect (a quick 1-second benchmark on first run) and remember the choice in localStorage.
4. **Report** `PERF-OLD-PC.md` with before/after tables and the exact changes.

## PART 7: Accessibility engineering foundations (about 3 hours)
Claude builds the accessible mode UI; you provide the plumbing and tests.
1. **`src/a11y/` module** (TypeScript, tested): `useReducedMotion()`, `usePrefersContrast()`, `useForcedColors()`, `useTextScale()` (reads/writes a 100-200% preference, sets `--a11y-scale` on `<html>`), `announce(message, politeness)` (a visually hidden `aria-live` region manager), `useFocusTrap()` and `useRestoreFocus()` for dialogs (pause, delete confirmation), `useRovingTabindex()` for lists.
2. **Settings store** `src/a11y/settings.ts`: a typed object `{ mode: 'standard'|'easy', textScale, contrast: 'normal'|'high', voice: boolean, voiceLang, sound: boolean, motion: 'full'|'reduced', holdTheme: boolean, assist: 'off'|'steer'|'auto' }` with defaults, validation, `localStorage` persistence (guarded try/catch), a subscribe API, and tests. **Claude will use this exact store.**
3. **Voice player** `src/a11y/voice.ts`: plays Friend A's recordings (`public/audio/voice/<lang>/<key>.ogg`) with a **queue** (no overlapping speech, priority interrupt for danger lines), volume, a **cooldown per key** (do not repeat "turn left" every second), a fallback to `speechSynthesis` when a file is missing (and silence if neither works), and tests with mocked audio.
4. **Captions component** `src/a11y/Captions.tsx`: shows a short caption for each sound/voice event ("Thunder", "Water splashing", "Turn left in 40 metres") for deaf or hard-of-hearing players; large text; auto-hides after 3 s.
5. **Keyboard map document** `A11Y-SPEC.md`: write the exact keyboard and button controls for the Accessible mode so tests and docs can rely on them: **Space or Up = go (hold), Down = stop, Esc = pause, H = help, M = mute, +/- = text size, V = voice on/off**, big on-screen **GO / STOP / PAUSE / HELP** buttons, every control reachable with Tab in a logical order. Claude will implement exactly this.

## PART 8: Scoring engine tests and a fairness check (about 2 hours; no database)
The owner is adding a **high score calculation** (a transparent formula with a breakdown). You verify it.
1. When the build arrives (`src/game/scoring.ts`), write **property-based tests** (add `fast-check`, pinned): the total never goes below 0, is monotonic in rescues and health remaining, penalties never exceed bonuses, rounding is stable, the breakdown lines **sum exactly to the total**, and the same run always gives the same score.
2. **Fairness simulation:** a script `scripts/score-sim.mjs` that plays 200 scripted runs per town (careful, reckless, idle, and rescuing styles) using the sim directly (no browser) and prints the **score distribution** (min / median / max). Recommend adjustments so a careful run clearly beats a reckless one and nobody can score absurdly high by exploiting (idle time, going back and forth near a shelter, etc.). Report cheat paths you find.
3. Write `SCORING.md`: the formula explained for the judges, in plain words, with a worked example.

## PART 9: Documentation and judges' evidence (about 2 hours)
1. `docs/ARCHITECTURE.md`: modules, data flow, what is real data vs simulated, how offline works, build and package steps, and a **Mermaid diagram** (render it to SVG too).
2. `docs/OFFLINE-PROOF.md`: a step-by-step "prove it works with no internet" script for judges (turn Wi-Fi off, run the launcher, play; include the Playwright offline test results and the audit table from Part 2).
3. `docs/TEST-REPORT.md`: unit test count, e2e results, axe results, performance numbers, with dates and the commit they ran on.

---

## Priority order (stop anywhere, but go in this order)
1. **Part 3** (launcher and packaging): without it the offline requirement fails. Then **Part 2** (offline audit).
2. **Part 1** (offline places) and **Part 7** (accessibility plumbing): Claude needs these to finish the accessible mode and offline search.
3. **Part 5** (UI kit): Claude needs it for the start-screen redesign.
4. **Part 4** (Playwright, offline tests) and **Part 6** (old-PC performance).
5. **Part 8** and **Part 9**, then round 7 (`FRIEND-B-round7-REALISM-ENGINE.md`).

## Rules
- **Everything must work with no internet at run time.** No CDN, no remote fonts, no analytics. The *only* allowed network use is optional online conveniences (live place search, weather, the owner's database) that **fail gracefully**.
- Licences: only MIT/BSD/Apache/OFL/CC0/CC-BY (credit) code and data, listed in `LICENCES.md`. For React Bits, follow Part 5 step 1 exactly.
- No changes to gameplay, the flood simulation or the existing tests except where this pack says so.
- Pin all versions. Keep `npx tsc --noEmit -p .` and `npx vitest run` green.
- Send in batches, each with a `CHANGES.md` (what, why, how to verify).
