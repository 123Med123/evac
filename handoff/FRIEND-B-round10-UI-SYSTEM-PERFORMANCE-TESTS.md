# Friend B, Round 10: make every screen look like the new Home, make it load faster, test every town with the bot, review the database (target: 12 to 16 hours, on top of Round 9)

This pack is ADDITIONAL to `FRIEND-B-round9-MORE-TOWNS-AND-DATA.md` (more towns, map audits, offline place search, reliable generation). Do Round 9 Part 1 and Part 2 first, then this pack. This one is **code and engineering**, in the real repository.

**The repository:** `github.com/123Med123/evac` (private; Medhansh will add you). Work from commit `073e064` or newer. The live game is https://evac-judges.vercel.app. Medhansh just rebuilt the start screen (`src/screens/Home.tsx`, `src/screens/home.css`, `src/ui/WaterLine.tsx`) in a minimalist Apple style after the judges said the old one looked "heavily vibe coded". Use it as the reference. Nothing else in the game looks like it yet.

**Rules for every code task**
- Plain React, TypeScript and CSS. **No new npm packages** (ask Medhansh first). Everything must work with no internet: no CDN, no web fonts from the internet, no remote images.
- Do not change behaviour that tests cover. `npm test` (201 tests) and `npm run typecheck` and `npm run build` must pass. Add tests for what you add.
- Keep the accessibility rules: Easy mode must stay usable by a 60-year-old (large controls, plain words); targets at least 44 by 44 px; visible keyboard focus; Calm screen and High contrast settings still work; text size (zoom) 100, 130 and 175 percent still fit; dark and light both finished.
- Deliver **a patch per task** (`git format-patch` or a zip of only the changed files in the same folders), with screenshots, so Medhansh can merge each one separately. Do not send one giant patch.
- Honesty rule: if something fails or you could not test it, say so in `Round10B/README.md` (DONE / PARTLY / NOT DONE, one line why). A written failure is worth more than a fake pass.

---------------------------------------------------------------------
## PART 1: One design system for the whole game (6 to 8 hours, the most visible job)

The judges look at every screen, not only Home. Right now Home is calm and Apple-like and the dialogs, bag, results, scores and shop still look like the old, busy style.

**1.1 Tokens first.** Home defines its own colours in `home.css` (`--h-bg`, `--h-surface`, `--h-ink`, `--h-ink-2`, `--h-line`, `--h-blue`, `--h-blue-text`, `--h-fill`, `--h-thumb`, `--h-red` for dark and for light; High contrast maps them back to the shared tokens in `styles.css`). Move these into a shared file `src/ui/tokens.css` (imported once from `main.tsx`) with neutral names (`--ui-bg` and so on), keep Home working unchanged, and keep the old `--bg`, `--panel`, `--ink` tokens working for the 3D HUD and anything you do not touch. Also define a small type scale (display, title, body, caption), radii (12, 20, 24, pill), shadows and a motion scale (150, 250 ms; none under Calm screen). Document it in `docs/DESIGN-SYSTEM.md` with a one-page table.

**1.2 Shared components** in `src/ui/kit/`: `Button` (filled blue, quiet grey, text link; 44 px minimum), `Segmented` (the Easy/Standard control from Home as a reusable component with correct radiogroup keyboard behaviour), `Sheet` (the dialog shell: backdrop, rounded panel, title, close button, focus trap using `src/ui/useModalFocus.ts`, Escape, returns focus), `Card`, `Field` (label + input + help + error, all associated for screen readers), `Toggle` (the switch), `Toast`. Only what you actually use. Add unit tests in the style the repo already uses (do not add a test library).

**1.3 Restyle these screens with the kit, one patch each, same behaviour:**
1. Comfort settings (`src/screens/A11yPanel.tsx`): clear groups, big switches, the language picker, the "Dark screen" switch, text size as a stepper.
2. Account (`src/screens/Account.tsx`): sign in, create account, email link, guest, signed in, guest upgrade, new password. The three tabs become a Segmented control; errors and the offline notice use one pattern.
3. High scores (`src/screens/Scores.tsx`): a clean list (rank, name, score, date), rename and delete inline, an empty state with the existing illustration, a clear "Easy | Standard | Mine" control.
4. How to play (`src/screens/HowTo.tsx`): large picture, one short step at a time.
5. Easy bag and Standard bag (`src/screens/EasyBag.tsx`, `src/screens/GoBag.tsx`, `goBag.css`): bigger, calmer item rows (large tick targets), the count, one primary "Leave home" button.
6. Results and Plan page (in `src/App.tsx` the `plan` screen, `src/screens/PlanPage.tsx`, `plan.css`): the score, a calm breakdown table, the Save score form, the printable plan. Printing must stay black and white friendly.
7. Shop (`src/screens/Shop.tsx`, `shop.css`).
8. Loading screen and the "Practice valley" and error states in `App.tsx`.
Do NOT restyle the 3D drive HUD (`DriveScreen.tsx`, `EasyHud.tsx`, `easy.css` HUD parts): it floats over a moving scene and is tuned separately. You may suggest changes in a note.

**1.4 For each screen deliver** screenshots at 390, 768 and 1440 px wide, dark and light, Easy and Standard mode, text size 100% and 175%, High contrast on. Name them `Round10B/ui/<screen>-<size>-<theme>.png`. Check keyboard-only use and that nothing overflows horizontally.

**Acceptance:** all 201 existing tests pass, the new kit has tests, and no screen shows a horizontal scrollbar at 390 px and 175% text.

---------------------------------------------------------------------
## PART 2: Faster loading (3 hours)

Friend A measured the live game (his files are `docs/round11/perf/` in the repo): Lighthouse Home is 100 for performance, but entering a town fetches about 1.12 MB of audio and 0.12 MB of town data, the go-bag took 2.25 s on a fast connection and about 8.3 to 8.9 s on slow 4G with a slow CPU, and the Easy drive's GO button appears about 17 to 19 s after choosing Easy mode (software-rendered, so only compare before and after on the same machine). The three.js chunk (139.5 KiB) loads on Home although Home never draws 3D.

**2.1 Keep three.js off Home.** Load the drive screen and everything that imports `three` lazily (`React.lazy` for `DriveScreen`, `world/setup` and anything that pulls the renderer) so the Home page does not download it. The `modulepreload` for the three chunk in the built `index.html` must go away. Make sure going from the bag to the drive does not show a blank screen (a calm "Getting your town ready" state), and that the offline warm-up (`scripts/warm-list.mjs`, `public/sw.js`, `src/app/offlineCache.ts`) still downloads the three chunk so the hosted site works offline after the first visit. Report bytes on Home before and after.
**2.2 Audio on demand.** Today town entry downloads ambient loops and thunder early. Load only the cues needed in the first seconds (UI click, engine) first and fetch the big ambient files (`rain_loop`, `water_rush_loop`, `thunder_*`, `siren_far`) in the background after the first frame of driving, without a gap in sound: if a loop is not ready yet, it simply starts when it arrives. Look at `src/game/sound.ts`. The offline release and the warm list must still contain every file.
**2.3 Images.** Check the town thumbnails (`public/thumbs/*.webp`, 640x360) and the other art for files bigger than they need to be. Make them smaller without visible loss (target under 40 KB each). Do not change file names.
**2.4 Prove it.** Script `scripts/bench.mjs` (Node, no new packages; can use the Chrome DevTools protocol over `--remote-debugging-port` like `docs/round11/perf/benchmark.mjs`) that records bytes and requests for: Home cold load, first town entry, first drive start. Run before and after your changes and put the table in `Round10B/perf/RESULTS.md`. Include Slow 4G and CPU x4 rows.
**Acceptance:** Home transfers less JavaScript than today; first drive start is not slower; the offline zip still plays with no internet (run Medhansh's release test: `npm run release`, extract, run `start.bat`, block all non-localhost requests).

---------------------------------------------------------------------
## PART 3: A bot that proves every town can be finished (3 hours)

Easy mode's car steers itself using `src/game/assist.ts`, and `src/game/assist.test.ts` and `assist.rescues.test.ts` already run the assist on the 7 shipped towns and the practice valley. Round 9 adds a dozen towns and about thirty city maps. Make adding a town safe.
**3.1** A test `src/game/towns.accept.test.ts` that discovers every bundle listed in `public/demo/index.json` (and later `public/places/`), builds the world the same way the game does (`prepareWorld`, see how the existing tests do it), runs the Easy assist with a seeded random generator for a fixed number of simulated minutes, and asserts: the car reaches the first person, reaches a shelter, never stands still longer than N seconds while claiming to chase someone, and never drives through a building. Print a one-line summary per town (seconds to first pickup, seconds to shelter, crashes). Keep total test time under 60 s (use a time-step simulation, no rendering).
**3.2** A script `scripts/town-report.mjs` that prints the same table as a CSV for any folder of bundles, so you can run it on your Round 9 bakes before sending them.
**3.3** Run it on the 7 shipped towns and on every Round 9 town you baked; send `Round10B/towns/ACCEPT.csv` and a list of towns that FAIL with the reason (for example "no road from home to any shelter" or "car stuck at street X"). Fix the data if it is a data problem, and report an assist problem (with the town and seed) if the code is at fault.

---------------------------------------------------------------------
## PART 4: Review the database and its permissions (2 hours; touch only a LOCAL copy)

The score table and the account profiles live in Supabase (Postgres). The files are `supabase/schema.sql` and `supabase/accounts.sql`; the client code is `src/game/supabaseScores.ts`, `src/game/highScores.ts`, `src/auth/*.ts`. **Never run anything against the live project.** Use a local Postgres (Docker image `supabase/postgres`, or plain Postgres with the `auth` schema stubs) so you can test the row-level-security policies safely.
**4.1** Read the policies and write down, in plain words, who can read, add, change and delete what (anonymous visitor, guest, signed-in player): `Round10B/db/PERMISSIONS.md` as a table.
**4.2** Write SQL tests (`supabase/tests/*.sql`, plain SQL that sets `request.jwt.claims` and `role` to simulate each kind of user) that prove: guests can add scores; a guest can change or delete only their own rows; nobody can change another player's row; a profile can only be read and changed by its owner; an out-of-range score (negative, over the game's maximum, a fraction) is refused; a name over 24 characters or empty is refused; two quick inserts are not blocked by mistake. Make each test print PASS or FAIL.
**4.3** List every gap you find with a suggested SQL fix (for example a missing CHECK constraint on `score`, no limit on how many rows one guest can add, a public view that shows `user_id`). Do not apply anything: send the SQL to Medhansh. `Round10B/db/GAPS.md`.
**4.4** One page "How the score table is protected" for the judges, honest about limits (for example: a determined person can still send a fake high score because the game runs in the browser; what limits it).

---------------------------------------------------------------------
## PART 5: Technical documentation for the judges (2 hours)

**5.1** `docs/ARCHITECTURE.md`: a clear map of the game for a technical judge, with Mermaid diagrams (they render on GitHub): the data path (OpenStreetMap or a baked bundle -> bundle -> world -> game), the flood model and real flood curves, the Easy-mode steering (`assist.ts`: route planning, pure pursuit, speed control, obstacle avoidance), scoring (`scoring.ts`), the offline design (static launcher, service worker, warm list), accounts and the score database. Say what each file does and where to start reading. 800 to 1200 words, no hype.
**5.2** `docs/TECHNICAL-QA.md`: 25 hard technical questions a judge could ask, each answered in 3 sentences with the file to look at ("How do you stop the car driving through buildings?", "How is the flood level chosen?", "What happens if Supabase is down?", "How do you handle a place with no shelter?", "How big is the download and why?", "What is not tested?").
**5.3** Check every statement against the code. Where the code does not do what the README or Devpost says, list it in `Round10B/docs/MISMATCHES.md`.

---------------------------------------------------------------------
## PART 6: Accessibility code fixes from Friend A's machine audit (3 hours)

Read `docs/round11/a11y/` (AXE-TRIAGE.md, RTL-FIXES.md, TARGETS.csv, KEYBOARD-MAP.md) and `docs/round10/a11y/`. Some items are already fixed (dialog focus trap in `src/ui/useModalFocus.ts`, text-size button names, switch contrast, the new Home). Do the rest:
**6.1 Urdu right to left.** Convert physical CSS (`margin-left`, `padding-right`, `left:`) to logical properties (`margin-inline-start` and so on) in the Easy bag, the Easy HUD and the shared dialog styles; mirror only decorative arrows and keep a physical left-turn arrow pointing to the player's left; isolate numbers and English key names with `<bdi>`. Test by choosing Urdu in Comfort settings. Screenshots before and after.
**6.2 Tap targets.** Find every control under 44 by 44 px on the screens outside Home at 390 px wide (use `docs/round11/a11y/TARGETS.csv` as a start, then check yourself) and fix them.
**6.3 Names and labels.** Every icon-only or image button has a name that includes its visible text; every form field has a label; errors use `role="alert"`; the results score and the Easy HUD hints are announced politely (`aria-live`) without repeating on every frame. Add tests where you can.
**6.4 Focus order and visible focus** in the bag, results, scores and shop screens.
**Acceptance:** list each fix with the file; re-run any axe check you can (axe-core is in Friend A's notes) and report the remaining violations honestly.

---------------------------------------------------------------------
## Delivery
- `Round10B/README.md` with every task DONE / PARTLY / NOT DONE and one line why.
- One patch per task (Part 1.3 has eight), screenshots, test output, `Round10B/perf/RESULTS.md`, `Round10B/towns/ACCEPT.csv`, `Round10B/db/*`, `docs/ARCHITECTURE.md`, `docs/TECHNICAL-QA.md`.
- Send partial deliveries as you go and tell Medhansh which patch is ready. Order: Part 2.1, Part 3, Part 1 (screens one by one), Part 6, Part 4, Part 5.
- No secrets in any file. Do not touch the live database. Original or properly licensed work only; list anything from outside in `Round10B/LICENCES.md`.
