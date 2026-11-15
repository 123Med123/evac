# Friend A, Round 11: automated tests in your lab, a kit for the real older-player sessions, better voices, full translations (target: 12 to 16 hours)

Thank you for Round 10. Your best find: **the old offline zip needed Node.js** (R10-A01). That is fixed. The new `evac-offline.zip` starts on Windows with only what Windows already has (PowerShell plus the .NET that ships with it), has a second PowerShell way (your candidate script, adapted, thanks) and a Node fallback, and the Node server now gives a real 404 for missing files and announces only the port that really opened (R10-A02 and R10-A03, also fixed). Medhansh will send you the new zip and its SHA-256.

**Read this first.** Your Round 10 README says your Round 9 brief and handoff "were unavailable". Round 9 (`FRIEND-A-round9-HUGE-PACK.md`) and Round 10 (`FRIEND-A-round10-MORE-WORK.md`) are both still open work. Ask Medhansh for both files today. This Round 11 is **in addition** and is built around what your lab CAN do (Linux, Chromium, Playwright, PowerShell 7) and what you cannot (real older players, physical Windows PCs). Where a task needs a real person or a real Windows PC, you prepare the kit and someone else runs it.

Everything goes in `Round11/`, zipped as `Evac-Round11-FriendA-partN.zip`, with `Round11/README.md` marking each task DONE / PARTLY / NOT DONE and one line why. Honesty rule as before: "NOT TESTED" is fine, a made-up pass is not.

---------------------------------------------------------------------
## PART 1: Automated end-to-end tests that live in the repo (4 hours)

You have Playwright. Write the tests so Medhansh can drop them into `tests/e2e/` and run them after every change. Use the live site (`https://evac-xi.vercel.app`) by default and the local release (`http://localhost:5180`) when `BASE_URL` is set.

**1.1 The judging path, as code** `tests/e2e/judging.spec.ts`. One test per requirement, each with a clear name:
- Junior: Easy mode (choose Easy, pick the practice valley, pack at least one item, leave home, press GO, hold until the neighbour is picked up, reach the shelter, see the results screen). The test uses only what an older player uses (visible buttons and the Space key), never internal APIs. The drive can take minutes: use a polling loop with a generous timeout, take a screenshot every 30 s, and fail with the last screenshot if the run stalls for 90 s.
- Junior: works without internet: run with all non-localhost requests aborted (`page.route('**/*', ...)`) and assert the Home screen, a baked town and a drive start still work and that no request left localhost.
- Senior: high score: finish a run, enter a name, press Save score, see it in High scores, rename it, delete it (confirm step). **Use a name starting with `QA-test-` and delete it at the end of the test, even when the test fails** (use `try/finally`). Never leave test rows.
- Senior: Supabase: the same test must also verify the row exists through the public scores endpoint (the live page's own network call is enough: assert on the request/response seen in the page).
- Drop 3: accounts: sign up with a throw-away address you control (read it from `process.env.QA_EMAIL`, skip the test cleanly if unset), sign out, sign in, assert the name and progress panel; also guest sign-in and sign-out.
**1.2 Every town** `tests/e2e/towns.spec.ts`: for each of the 7 towns (read `demo/index.json`), start Easy mode and assert the drive screen appears, GO moves the car (the distance shown goes down within 20 s), no console errors, no failed requests to the town files. Full runs are optional (mark them `@slow`).
**1.3 Launcher tests** `tests/launcher/serve.spec.ts` (Node test runner or Playwright request API): start `launcher/serve.mjs` on a random port against `dist/` and assert: HTML 200, JS content type, missing `.json` is 404, `..` and `%2e%2e` paths refused, range request returns 206 with the right `Content-Range`, HEAD works, 50 parallel requests succeed, busy port moves to the next port and only that port is printed. Also run **`launcher/serve.ps1`** under PowerShell 7 on Linux if you can (it uses `HttpListener` and `Add-Type`, which PowerShell 7 supports on Linux; the Windows-only parts are the `\` path separator and `Start-Process`, so you may need `EVAC_NOOPEN=1` and tell us what failed). Report what you could not test.
**1.4 Delivery:** `Round11/tests/` with the specs, a `playwright.config.ts`, a `README.md` (how to run, how long it takes), and one full run's HTML report plus trace for any failure.
**Acceptance:** the judging spec passes against the live site once, or fails with a screenshot that shows exactly where.

---------------------------------------------------------------------
## PART 2: Accessibility audit with machines (3 hours)

**2.1 axe-core** on every screen and state, in light AND dark, at 100%, 130% and 175% text size, with and without High contrast and Calm screen: Home (signed out, signed in, offline, error), Account (all 6 states), Comfort settings, How to play (8 steps), Easy bag, Easy drive (before GO, going, near a turn, near the shelter), Easy results with the Save score form, High scores (empty, with data, rename, delete confirm), Shop, Plan, Standard drive. Script `Round11/a11y/axe-run.ts`; output `AXE-RESULTS.json` plus `AXE-TRIAGE.md`: each violation, the exact element, how serious, and the fix as a concrete code or CSS change Medhansh can paste. Distinguish real problems from false positives (say why).
**2.2 Contrast table:** every text colour pair actually used (read computed styles in the browser, both themes, both contrast settings) with the ratio and PASS/FAIL against WCAG 2.2 AA (4.5:1 text, 3:1 large text and UI parts). `Round11/a11y/CONTRAST.csv`.
**2.3 Targets:** every interactive element at 390 px, 768 px and 1280 px wide with its size; list all under 44 by 44 px. (Your Round 10 found the Home top bar at 40 px high: a new Home design is being made, but the other screens still need checking.) `Round11/a11y/TARGETS.csv`.
**2.4 Keyboard map:** with Playwright, press Tab through each screen and record the order of focused elements with their accessible names; flag any element with no visible focus ring (compare screenshots) and any keyboard trap. `Round11/a11y/KEYBOARD-MAP.md`.
**2.5 Urdu right-to-left (your R10-C01):** list every element on the Easy bag, drive HUD, results and settings that does not mirror correctly; for each, the CSS fix (logical properties such as `margin-inline-start`, `dir` handling, arrow icons that need flipping). `Round11/a11y/RTL-FIXES.md`.
**Acceptance:** every violation has a proposed fix; false positives are explained.

---------------------------------------------------------------------
## PART 3: Speed and weak computers (2 hours)

**3.1 Lighthouse** (Chromium, desktop and mobile presets) on Home, a town drive start and High scores: performance, accessibility, best practices, plus the offline check. Run each three times and report the median. `Round11/perf/LIGHTHOUSE.md`.
**3.2 First-load cost:** total bytes and request count on a cold cache for Home, for the first town, for the first drive; time to interactive at CPU throttle 4x and 6x and "Slow 4G". `Round11/perf/FIRST-LOAD.csv`. The Easy-mode players may use old computers: what is the first thing that makes it slow?
**3.3 Bundle map:** run a source-map explorer or `vite build --report`-style analysis on the production JS; list the 10 biggest modules and anything not needed on the Home page. `Round11/perf/BUNDLE.md`.
**3.4 Frame rate:** in Chromium with software rendering (a weak computer stand-in) record frames per second during the Easy drive (use `requestAnimationFrame` counting via Playwright `page.evaluate`) at 3 quality settings if the game has them. `Round11/perf/FPS.csv`.

---------------------------------------------------------------------
## PART 4: The older-player sessions kit (3 hours; someone else runs the sessions)

The judges asked for a game a 60-year-old can use. The strongest evidence is five real sessions. Your lab cannot run them, so build everything that makes them easy to run and easy to learn from.
**4.1 Recruiting message** (WhatsApp/email/poster text, plain English, 80 words) and a one-page plain-language **consent sheet** (what we record, no names, they can stop any time, notes only, no video unless they agree in writing). `Round11/sessions/RECRUIT.md`, `CONSENT.pdf`.
**4.2 Facilitator script** `Round11/sessions/SCRIPT.pdf` (A4, 14 pt): what to say word for word, what not to say (no hints), when to help (after 60 s stuck), how to stay silent, how to end. Include a "what to do if they get upset or tired" box.
**4.3 Observation sheet** `Round11/sessions/OBSERVE.pdf`: a printable table with one row per task (find Easy mode, pick a town, pack bag, press GO, press STOP, understand the arrow, pick up the neighbour, reach the shelter, change text size, find the score), columns: done alone / needed a hint / failed, seconds, quote, what they clicked wrongly. Leave space for notes.
**4.4 Questionnaire** `Round11/sessions/QUESTIONS.pdf`: 10 plain questions (a plain-language version of the System Usability Scale, 1 to 5 with big face icons, plus 3 open questions). Say where the wording is adapted from.
**4.5 Spreadsheet** `Round11/sessions/RESULTS-TEMPLATE.xlsx` (or `.csv` plus a formula sheet): one tab per person, a summary tab that computes task success rate, median time per task, mean score on every question and a score per person, and the top 10 problems ranked by number of people. Test the formulas with fake data and say the data is fake.
**4.6 Remote version** for relatives in other cities: a one-page guide to running the session over a video call (how to share the screen, how to see their hands, what to ask them to say aloud).
**4.7 Ethics and safety note** `Round11/sessions/ETHICS.md`: anonymity, storing notes, not recording without consent, no payment promises.
**Acceptance:** a person who has never seen the game can run a session from your kit alone.

---------------------------------------------------------------------
## PART 5: Better voices (3 hours)

The game's spoken help uses short recorded clips (an old, robotic voice) with the computer's own voice as backup. Improve it with open, properly licensed voices.
**5.1 Survey** `Round11/voice/SURVEY.md`: which open text-to-speech voices exist for English, Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Urdu and Spanish that are free to use in a game that is shown to the public (for example Piper voices, Coqui, MMS-TTS, eSpeak NG). For each: name, licence (the licence must allow use in a competition entry and redistribution of the generated audio; CC0, MIT, Apache-2.0, CC-BY with credit text), quality (rate 1 to 5 after listening), whether it sounds calm and clear for an older listener. Say clearly which languages have no good open voice.
**5.2 Produce** the 14 voice lines from Round 9 plus the 12 extra lines from your Round 10 (`I1`) in every language that has a good voice: Ogg Vorbis, mono, 22.05 kHz, about 48 kbps, loudness about -16 LUFS, each under 40 KB and under 8 s, trimmed. Folder `Round11/voice/<lang>/` with `MANIFEST.json` in the format `{ "key": { "file": "left.ogg", "text": "...", "seconds": 1.2 } }`.
**5.3 Listening log** `Round11/voice/LISTENING.csv`: for each clip, wrong word stress, wrong number reading, robotic artefact, too fast; and which clips you redid. Mark clips that a native speaker has NOT yet approved as `unreviewed`, and write who should review them.
**5.4 Licences** `Round11/voice/LICENCES.md`: exact credit text for every voice and tool used.

---------------------------------------------------------------------
## PART 6: Finish the translations (4 hours plus native reviewers)

Your Round 10 sheets are ready for reviewers but still carry the original draft text. Two jobs:
**6.1 Collect native reviews** for as many of the 10 languages as you can (see Round 10 Part C). Apply the changes and deliver corrected `Round11/translations/<lang>.json` (same 143 keys, valid JSON). For each language a `REVIEW-STATUS.md`: reviewed by a fluent speaker (yes/no, what kind of person, no names), date, number of keys changed.
**6.2 The rest of the game.** Only the Easy-mode screens are translated. Take every other string a player reads on Home, Account, High scores, Shop, Plan and Results (you started this in `MISSING-STRINGS.csv`; extract the full list from the Home kit sources and the live site) and produce first drafts in Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Urdu and Spanish in one sheet `Round11/translations/ALL-STRINGS.csv` with columns `key, English, hi, te, ta, bn, mr, gu, kn, ml, ur, es, reviewed`. Keep the same plain words as the Easy mode files (use their existing translations of repeated words such as GO, STOP, shelter, score so the whole game says the same word). Mark anything you are unsure about with a `?`.
**6.3 Glossary** `Round11/translations/GLOSSARY.csv`: the 40 words the game uses most (shelter, go-bag, flood peak, rescue, health, coins, shop, score ...) in every language, with the chosen word, one alternative, and why.

---------------------------------------------------------------------
## PART 7: The judges' package, kept honest (2 hours)

**7.1** Rewrite `devpost/DESCRIPTION.md` and `TEAM-AND-AI.md` for the FINAL game (Medhansh will give you a feature list): include Easy mode, offline (no install needed on Windows), scoring, Supabase (add, edit, delete scores), accounts (email and password, email link, guest), and the new design. Include a short, honest "What we tested and what we did not" section using the real status of your own README (physical Windows machines, older-player sessions and native reviews are still pending if they are).
**7.2** Update `HANDOUT.pdf` (A4 and Letter) for the new start.bat: two steps (Extract All; double-click start.bat), what the black window means, what to do if Windows shows a warning (use the wording Medhansh's README gives; do not invent screenshots of dialogs you have not seen: mark any mock picture "illustration").
**7.3** `Round11/judges/TABLE-CARD.pdf`: one page for the judges' table: the five requirements, where to click to see each one, and the exact 60-second proof for each.
**7.4** `Round11/judges/EVIDENCE-INDEX.md`: a table mapping every claim in the Devpost text to a file in the repo or in your Round 9 to 11 folders (a screenshot, a test result, a session sheet). Any claim without evidence gets the word UNPROVEN so it can be removed.

---------------------------------------------------------------------
## Stretch
1. A visual-regression baseline: Playwright screenshots of 10 screens x 3 viewports x 2 themes x 3 text sizes into `tests/visual/`, with `toHaveScreenshot` thresholds.
2. A one-page "Evac for families" leaflet that a grandchild can print for a grandparent.
3. Test the Easy drive at 200% browser zoom and describe what breaks.

## Order of work
1. Part 1 (tests), Part 2 (machine audit).
2. Part 4 (sessions kit), Part 7.
3. Part 6, Part 5.
4. Part 3, then stretch.
5. Anything still open from Round 9 and Round 10.

## Delivery rules
- Folder layout exactly as above; `Round11/README.md` with the status of every task.
- Original or properly licensed work only; list every outside tool, font, voice and image in `Round11/LICENCES.md`.
- No real names or emails in any file. Test accounts only with an inbox you control; delete them afterwards.
- Never leave test scores in the live database (names starting `QA-test-`; delete them).
