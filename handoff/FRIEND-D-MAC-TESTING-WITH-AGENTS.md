# Friend D: finish ALL the testing on a MacBook, with AI agents (target: 8 to 12 hours)

You have a MacBook and an AI agent tool (GPT Astra). That is exactly what this job needs: the game has been tested a lot on Windows and in a lab, but **never on a Mac, never in Safari, never with a real email inbox, never with VoiceOver, never with real people over 55**. Your job is to run every test below, **using agents to do the repetitive clicking and measuring**, and to report what is really broken. A clear written FAIL is worth more than a pass you did not run.

**The game:** https://evac-judges.vercel.app (the judges' link; same build as https://evac-xi.vercel.app).
**The code:** `github.com/123Med123/evac` (private; Medhansh will add you), commit `73d06f8` or newer. Clone it, `npm install`, then `npm test` (201 tests should pass) and `npm run build`.
**What it is:** a 3D flood-evacuation game made from real OpenStreetMap places. Easy mode is for 60+ players: the car steers itself, you press big GO and STOP buttons. Standard mode: you steer with the arrow keys. Scores go to a real Supabase database; accounts save progress; the game also runs offline from a zip (`start.bat` on Windows, `start.command` on Mac).

## Rules (read first)
- **Test scores:** any name you save must start `QA-D-` and you must delete every one you made (use the game's Delete button). Never touch other people's rows.
- **Accounts:** you may create ONE test account with an email address you own. Tell Medhansh its address when you finish so he can delete it from the database. Guest sign-in is unlimited.
- **Be gentle:** the map comes from free public servers. No loops of dozens of "Build my town" requests; at most one every few seconds.
- **No hacking.** Only what the game's own pages let a normal person do, plus the browser developer tools.
- Do not change the repository. Report only. Send blockers (the game will not start, sign-in broken, scores lost) to Medhansh **immediately**, not at the end.
- **Honesty:** if an agent claims "all passed", you check at least a sample yourself and say which results you personally watched.

## Already known (do not report again)
- Building a new place from an address or coordinates sometimes fails or is slow when the free OpenStreetMap server is busy. (The game retries once and says so. Do report a failure that lasts more than 5 minutes or a message that is wrong.)
- The offline zip needs Node.js **or** Python 3 on a Mac (the Windows launcher is built in). Say what you saw.
- Translations (Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Urdu, Spanish) are drafts that no native speaker has reviewed. Only note layout problems and missing text, not wording.
- The first reading of the Easy HUD distance used to flash "10 metres": fixed in the live build.

## How to use your agents
Give each agent ONE area, the rules above, and the exact output format below. Run them one after another (two at once can fight over the same browser). Ask every agent to save **screenshots and a short screen recording for each FAIL**, and to write exact steps. Good agent tools here: Playwright (headed Safari/WebKit, Chromium, Firefox), the Chrome DevTools protocol, and `screencapture`/QuickTime for recordings. Review every agent's report before you send it.

**Bug format (every finding):** `ID | where | browser+OS | steps to reproduce | expected | actual | severity (blocker / major / minor) | evidence file`

---------------------------------------------------------------------
## PART 1: The judging paths in Safari, Chrome and Firefox on the Mac (2 to 3 hours)
**Agent A1 "paths".** For each browser (Safari, Chrome, Firefox):
1. Home loads; nothing broken on screen.
2. **Easy mode full run** in the Practice valley: choose Easy mode, Practice valley, pack at least one item, "Leave home", skip the intro with Enter, press GO, let the car pick up the neighbour (press STOP when it asks), reach the shelter, press **Finish and see my score**, read the results, type a name `QA-D-<browser>`, press Save score, open **High scores**, find the row, **Rename** it, then **Delete** it (confirm). All of it.
3. Repeat the Easy full run in two real towns (Ellicott City and Hussain Sagar).
4. **Standard mode full run** in two places: pack the bag, drive with the arrow keys, rescue a person, reach a shelter or crash, finish, results, save, delete.
5. Shop: buy something, equip a car skin, reload the page: is it still there? Try to buy something you cannot afford.
6. Print the plan page to PDF (Cmd+P): is it readable and black-and-white friendly?
7. Comfort settings: text size 100/130/175 percent, High contrast, Calm screen, "Dark screen" on and off, Language Hindi and Urdu (does Urdu flip to right-to-left?).
**Report per browser:** PASS or FAIL for each numbered step, plus every glitch (audio not playing, stuck car, white screen, slow frames, wrong layout). **Safari specifically:** audio only starts after a click (is that handled?), full-screen and resize, trackpad, the sticky top bar blur on Home, the swipeable town row, the Easy/Standard switch.

## PART 2: Accounts with a real email inbox (1 to 2 hours)
**Agent A2 "accounts".** (An agent cannot read your inbox: **you** do the email steps by hand and the agent does the rest.)
1. Create an account with email + password. Is the "Hi, name" shown on Home? Close the browser, reopen: still signed in? Are coins and best scores kept?
2. Sign out, sign in again. Wrong password: is the message plain English? Empty fields? Invalid email?
3. **Emailed sign-in link:** request it. How long until the email arrives (check spam)? Does the link bring you back signed in on the **same** site address you used (judges link vs main link)?
4. **Forgot password:** request it. Does the email arrive? Does the link open a "choose a new password" screen? Can you sign in with the new one?
5. **Guest:** Continue as a guest, play a run, save a score, then add your email to keep it ("Keep this progress for good"). Sign out and in with that email: is the progress still there?
6. **Two devices:** sign in on the MacBook and on a phone. Buy something in the Shop on one; does it show on the other after a reload?
7. Offline: turn Wi-Fi off, open Sign in: is the message plain and does the game still work?
Write the exact wording of every email and error message you see.

## PART 3: The offline zip on a Mac (1 to 2 hours)
**Agent A3 "offline-mac"**, with you watching. Medhansh will send `evac-offline.zip` (SHA-256 `C67645F0544EA3670A60336C037CA9A3F30786890A59DA0B43BD9D04C780B4D4`; check it with `shasum -a 256`).
1. Unzip with Finder (double-click). Open Terminal in the folder and run `sh start.command`. Which program did it use (Node or Python 3)? What did it print? Did the browser open? Time from command to a running game.
2. Double-click `start.command` in Finder: what does macOS say (Gatekeeper warning, "cannot be opened", permission denied)? Write the exact words and what you clicked to get past it. (Zips made on Windows lose the executable flag: running `sh start.command` is the expected way. Say if the README makes that clear.)
3. **Turn Wi-Fi off completely.** Play an Easy run in two towns. Open the browser's Network panel: any request to anything except `localhost`? Does anything visibly break (map search, weather and sign in should say they need the internet)?
4. Try Safari, Chrome and Firefox against `http://localhost:5180`.
5. Start it twice (second Terminal window): what happens with the busy port?
6. Close the Terminal window while playing: what happens?
Deliver a short `OFFLINE-MAC.md` with exact messages and screenshots.

## PART 4: Accessibility on the Mac (2 hours): the one thing only you can do
**VoiceOver** (turn on with Cmd+F5) is a real screen reader. Nobody has done this pass yet.
1. Home: can you hear the headline, the Easy/Standard choice (should say "radio button, 1 of 2"), the search box and its help, the town buttons? Is anything announced twice or not at all? Can you operate everything with VoiceOver and the keyboard only?
2. Open each dialog (Comfort settings, Sign in, High scores, How to play, Shop): is the dialog announced, does focus stay inside, does Escape close it, does focus return to the button you pressed?
3. Easy bag: can you tick items? Is the "Leave home" button reachable?
4. Easy drive: are the goal and distance read out when they change? (The 3D scene itself cannot be read; the text hints must be.) Are GO and STOP named?
5. Results screen: is the score and the Save score form readable and usable?
**Mac settings:** System Settings > Accessibility > Display > "Reduce motion", "Increase contrast", "Reduce transparency", and Zoom (Ctrl+scroll), and the browser's larger text. Does the game follow them (Calm screen, High contrast)? Screenshots.
**Keyboard only:** use Tab, Shift+Tab, Enter, Space, arrow keys and Escape only. Is there ever a trap, an invisible focus, or something unreachable?
**Spoken help:** Easy mode speaks with a recorded English voice; other languages use the Mac's own voices. Switch to Hindi and Spanish: does it speak? Is the caption on screen too?
Write what VoiceOver said for each screen in `VOICEOVER.md` (what was read, what should have been).

## PART 5: Agent-driven automated suites (1 to 2 hours)
**Agent A5 "playwright".** In the repo, Friend A's Playwright tests are in `docs/round11/tests/` (specs: `judging.spec.ts`, `towns.spec.ts`, `serve.spec.ts`, plus `game.ts` helpers and a config). Copy them to a `tests/` folder in your own working copy, install `@playwright/test` there (your machine only; do not add it to the repo), run them against the live site with `BASE_URL=https://evac-judges.vercel.app` in Chromium **and WebKit (the Safari engine)**, and fix any broken selectors in your copy (the Home page was redesigned after he wrote them: the mode choice is now a radiogroup, the search label is "Where do you live?"). Report which tests pass and why the others fail (test problem vs real bug). Send your fixed copy of the tests back: Medhansh will keep them.
**Screenshot matrix:** with Playwright, take screenshots of Home, Account dialog, Comfort settings, High scores, Shop, How to play, Easy bag, Standard bag, Easy HUD and results at 390, 768 and 1440 px wide, dark and light, text 100% and 175%, in WebKit and Chromium. Look at them yourself (or have an agent flag cut-off text, overlaps, horizontal scrolling). Send the folder.

## PART 6: Speed and memory on a real GPU (1 hour)
1. In Chrome: DevTools > Lighthouse; run mobile and desktop on Home (three times each; report the median) and the Performance panel during an Easy run: frames per second while driving (a MacBook has a real GPU: is it a steady 60 or 30?). Do the same in Safari (Develop menu > Show Web Inspector > Timelines).
2. **Memory leak test:** play 5 short runs back to back (start a town, drive 20 seconds, Quit to menu). Watch memory (Chrome Task Manager, or Activity Monitor for the browser tab). Does it keep growing? Any console warning like "Too many active WebGL contexts"? Any slow-down by run 5?
3. Slow network: Chrome DevTools > Network > "Slow 4G" and CPU 4x slowdown. How long until Home is usable, and until the first town is playable?

## PART 7: Try to break it (1 to 2 hours)
**Agent A7 "chaos".** On an Easy run and a Standard run: reload the page mid-drive; press the browser Back button mid-drive and on every screen; hide the tab for 2 minutes and come back; resize the window mid-drive; switch Wi-Fi off mid-drive and on again; double-click or mash every button (Save score twice quickly: one row or two?); open the game in two tabs; clear site data mid-run; use a **private window**; start Easy mode, then switch to Standard in Comfort settings mid-run. For each: does the game recover with a clear message, or break (white screen, stuck, lost score, duplicate rows)?
**Inputs:** in the Save score name box try an empty name, 1 letter, 60 letters, an emoji, right-to-left text, `<b>bold</b>` and `<img src=x onerror=alert(1)>`: the table must show them as plain text and no alert may ever pop up.
**Permissions (safe version):** open the game in two different browsers (two guest sessions). Save a score as guest 1. As guest 2, try to rename or delete guest 1's row (the buttons should not be there or should fail). Report exactly what you see. Delete your rows afterwards.

## PART 8: Real older players (the most valuable test, 2 to 3 hours of people time)
Friend A made a full kit in the repo: `docs/round11/sessions/` (START-HERE.md, SCRIPT.pdf, OBSERVE.pdf, QUESTIONS.pdf, CONSENT.pdf, RESULTS-TEMPLATE.xlsx). Ask 3 to 5 people aged 55+ (family, neighbours; get their OK first; no names in your files). Follow the script **without helping** for the first 3 minutes. Watch whether they can: find Easy mode, pick a town, pack the bag, press GO and STOP, understand the arrow, rescue the neighbour, reach the shelter, make the text bigger, find their score. Fill the observation sheet and the questionnaire. Summarise the top problems by how many people hit them. This is the evidence the judges asked for.

---------------------------------------------------------------------
## What to send back (one folder or zip, partial deliveries welcome)
- `RESULTS.md`: a table, one row per numbered test above: PASS / FAIL(bug ID) / NOT TESTED (and why), browser and macOS version, who ran it (you or an agent).
- `BUGS.md`: every bug in the format above, worst first. Evidence in `evidence/`.
- `OFFLINE-MAC.md`, `VOICEOVER.md`, your fixed Playwright tests, the screenshot matrix, the Lighthouse numbers, the older-player notes.
- A list of every QA-D- score you saved and confirmation that you deleted them, plus the email address of your test account.
**Order of work:** Part 1, Part 2, Part 3 (these are the judging risks), then Part 4, Part 7, Part 5, Part 6, Part 8.
