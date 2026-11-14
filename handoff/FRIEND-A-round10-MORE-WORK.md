# Friend A: Round 10, the second big pack (target: 12 to 16 more hours, on top of Round 9)

You are Friend A. This pack is ADDITIONAL to `FRIEND-A-round9-HUGE-PACK.md`. Do not redo anything from Round 9 and do not skip Round 9 either: where a Round 9 task is not finished, finish it first (Part 1 and Part 2 of Round 9 are still the most valuable things you can do). Round 10 covers what Round 9 did not: a new no-install offline version, deeper accessibility, security and cheating tests on the score table, a full translation review, the demo video, town fact-checks, tablet and touch tests, and a long list of small content jobs.

Live game: https://evac-xi.vercel.app. Every task has a file name and an acceptance test. Put everything in `Round10/` and send one zip `Evac-Round10-FriendA.zip` plus a `Round10/README.md` that marks each task DONE / PARTLY / NOT DONE with one line why. Send partial zips as you go.

**Honesty rule:** a failed test written down clearly is worth more than a pass you did not run. If you could not test something, write "NOT TESTED" and why.

Bug format everywhere: `ID | where | steps to reproduce | expected | actual | severity (blocker/major/minor) | screenshot name`. Blockers go to Medhansh in a message immediately.

---------------------------------------------------------------------
## PART A: Test the new "nothing to install" offline version (highest value, 3 hours)

The judges said the game must run from the coder's desktop with no internet. The old release needed Node.js installed. The new release (Medhansh will send `evac-offline.zip`) starts with a double-click on Windows using only what Windows already has. Your job is to try to break it on real, different computers. Nothing replaces testing on a computer that is not Medhansh's.

**A1. Clean Windows test matrix** `Round10/offline/WINDOWS-MATRIX.csv`. Rows = every Windows computer you can borrow (family, school, library, a friend; aim for 5+; include one old one, one school/work computer with restrictions, one with Windows 10 and one with Windows 11, one with a non-admin account). Columns: Windows version, Node.js installed (yes/no, check by opening a terminal and typing `node -v`), browser used, how the zip was received (email, USB, download), "Extract All" done (yes/no), start.bat result (PASS / FAIL(bug ID)), seconds from double-click to game visible, any Windows warning shown (write the exact words), antivirus name and whether it complained, did the black window stay open, did it open the browser by itself, played Easy mode for 5 minutes with Wi-Fi OFF (PASS/FAIL).
**A2. Wrong-way tests** (each one a line in `Round10/offline/WRONG-WAYS.md`: what you did, what happened, what the message said, would a 60-year-old understand it): run start.bat from inside the zip without extracting; extract to a folder with spaces and an apostrophe in the path; extract to the Desktop, to OneDrive, to a USB stick; run start.bat twice at once (second window); close the black window then reopen the browser tab; start with port 5180 already in use (run any other local server first, or ask Medhansh how); unplug the network cable while playing; put the computer to sleep and wake it; rename the folder while it runs.
**A3. Windows warnings** `Round10/offline/WARNINGS.md`: screenshot every dialog that appears (SmartScreen "Windows protected your PC", "Open File - Security Warning", Windows Firewall, antivirus). Write the click path that gets past each, and check the README-OFFLINE.txt wording matches what you really saw. Propose better wording.
**A4. Mac and Linux** (only if you have access): follow `README-OFFLINE.txt`: `sh start.command`. Report whether Node or Python was used, any message, whether the browser opened. Same matrix columns in `Round10/offline/MAC-LINUX.csv`.
**A5. Stopwatch** `Round10/offline/TIMES.md`: unzip-to-playing time on 3 computers, size of the extracted folder, size of the zip, anything that is slow on an old computer (first town load, first drive).
**A6. No-internet proof** `Round10/offline/NO-INTERNET.md`: with Wi-Fi off and the network cable out, play one full Easy run in Ellicott City and one in Hyderabad. Open the browser's developer tools, Network tab, and tick off: no request to any address except localhost; list any request that failed and whether the player saw anything wrong. Say what the page shows where the internet is needed (search box, weather, sign in, online scores).
**A7. Write the one-page handout** `Round10/offline/HANDOUT.pdf` (A4 and Letter): "How to run Evac with no internet", large print (16 pt min), 5 steps with screenshots of the real dialogs. This goes on the judges' table.
**Acceptance:** at least 5 Windows computers tested, two with no Node.js, with real results (including failures).

---------------------------------------------------------------------
## PART B: Break the score table (security and cheating, 2 to 3 hours)

Judges asked for a real database where you add, modify and delete. They may try to cheat or break it. Do the following in the live game using only the browser (no hacking tools, only the game's own pages and the browser developer tools console). Do NOT touch other people's data and do NOT run anything that floods the server. Use scores named `QA-test` and delete every one of them afterwards.

**B1.** Save a score normally (guest, then signed in). Confirm it shows in High scores, then rename and delete it. Then do the same for a score saved while signed out. Write each result in `Round10/security/CRUD.md` with screenshots.
**B2. Input abuse:** names that are empty, 1 letter, 60 letters, 500 letters, only spaces, emoji, right-to-left text, `<b>bold</b>`, `<img src=x onerror=alert(1)>`, quotes `'"`, and a long word without spaces. For each: was it accepted, how was it shown in the table (does any of it run as code or break the layout), was the message clear if refused. File: `Round10/security/NAMES.md` (table).
**B3. Number abuse** (ask Medhansh to explain how to read the game's saved score in the console if you need it): can you save a score that is higher than the game could produce? negative? decimals? Say what the game did. File: `Round10/security/SCORES.md`.
**B4. Other people's rows:** sign in as account 1, save a score; sign in as account 2 on another browser: can account 2 rename or delete account 1's score? Can a guest rename or delete a signed-in player's score? Can anyone rename a guest's score (this is allowed by design for guests; confirm and note it)? Report exactly.
**B5. Privacy:** while signed in, look at what the High scores page shows about others: any email, id or anything you would not want public? Check the browser's Network tab responses for the scores table and your profile: list every field that is sent. File `Round10/security/DATA-SHOWN.md`.
**B6. Offline and flaky:** save a score with Wi-Fi off (does it say so, is it kept on this computer, is it sent later when Wi-Fi returns, is it ever duplicated?), then switch Wi-Fi on and check the online table. File `Round10/security/OFFLINE-SAVE.md`.
**B7. Delete my data:** is there a way for a player to delete their account and scores? If not, write the 5 steps a player would need and flag it as a gap for Medhansh.
**Acceptance:** every sub-task has results; list every gap as a bug with severity.

---------------------------------------------------------------------
## PART C: Translations, full review (3 to 4 hours plus native reviewers)

The game has Easy-mode text in English plus draft translations in Hindi (hi), Telugu (te), Tamil (ta), Bengali (bn), Marathi (mr), Gujarati (gu), Kannada (kn), Malayalam (ml), Urdu (ur) and Spanish (es). Files: `public/locales/simple/<lang>.json`, same keys as `en.json`. Nobody who speaks these languages has reviewed them.

**C1. Native review.** For each of the 10 languages find a fluent speaker (family, friends, a teacher, a community group). Give them a sheet `Round10/translations/review/<lang>-REVIEW.csv` with columns: key, English, current translation, "is it correct? (yes/no)", "is it natural for a 60-year-old? (yes/no)", suggested fix, reviewer initials. Generate the sheets from the JSON files (Medhansh can send them if you cannot). Collect the answers.
**C2. Corrected files.** Deliver `Round10/translations/<lang>.json` with the fixes applied (same keys, valid JSON, no key removed). A `NOTES.md` per language: decisions (for example "GO written in English letters because ..."), words you were not sure about.
**C3. Right-to-left (Urdu):** play Easy mode in Urdu: list every layout problem (arrows pointing the wrong way, buttons in the wrong order, numbers, mixed English words). Screenshots. `Round10/translations/URDU-RTL.md`.
**C4. Fonts:** for each language, find characters that show as empty boxes or look wrong anywhere in the Easy screens and the how-to guide. `Round10/translations/FONT-GAPS.md`.
**C5. Standard-mode and Home text.** Only Easy-mode screens are translated. Make a list of every other visible string in Home, Account, High scores, Shop, Plan, Results (copy from the live site; or ask Medhansh for the list) in `Round10/translations/MISSING-STRINGS.csv`: key or screen, English text, and a first draft in Hindi and Telugu with a reviewer check. This prepares the next round of translation work.
**C6. Voice in more languages.** Round 9 asked for Hindi plus one more language for the 14 voice lines. Add Telugu, Tamil and Bengali (same 14 keys, same format: Ogg Vorbis mono 22.05 kHz 48 kbps, `Round10/voice/<lang>/` and `MANIFEST.json`). Have the same native reviewer listen. Reject any robotic or wrongly stressed line and redo it.
**Acceptance:** at least 4 languages fully reviewed by a native speaker; every language has a NOTES.md saying whether it was reviewed and by what kind of person (do not give names).

---------------------------------------------------------------------
## PART D: The demo video (3 hours)

Judges and Devpost visitors will watch a video before they play.

**D1. Script** `Round10/video/SCRIPT.md`: 3 minutes, calm voice-over, written for someone who has never seen the game. Order: the problem (30 s: one real flood story with a sourced fact), Easy mode for an older player (60 s: pack the bag, big GO, voice, arrive), the real towns and scoring (30 s), accounts and the database (30 s), working with no internet (20 s), what is next (10 s). Each line has the screen to show next to it.
**D2. Shot list** `Round10/video/SHOTLIST.csv`: shot number, seconds, what is on screen, exact click path, what to avoid showing (emails, private data).
**D3. Record** with the live site (Windows: Xbox Game Bar or OBS; Mac: QuickTime). 1920x1080, 30 fps, system sounds off, browser zoom 125%, text size set to 130% in Comfort settings so it reads on a phone. Do the offline part by really turning Wi-Fi off. Deliver `Round10/video/evac-demo-3min.mp4` (under 100 MB, H.264, AAC), a `evac-demo-90s.mp4` cut, a `evac-demo-30s.mp4` cut, captions file `evac-demo-3min.srt` and `.vtt`, and a thumbnail `video-thumb-1280x720.png`.
**D4. Caption check:** captions must match the voice-over exactly, one or two lines, max 42 characters per line, reading speed max 17 characters/second. Verify by watching with sound off.
**Acceptance:** a stranger (not on the team) watches the 3-minute video and can say, in their own words, what Easy mode is for and that it works offline. Write what they said in `Round10/video/VIEWER-FEEDBACK.md`.

---------------------------------------------------------------------
## PART E: Touch, tablet and phone (2 to 3 hours)

Older people often use tablets. We have not tested touch properly.

**E1.** Test on a real tablet (iPad or Android; if none, the largest phone you can borrow) in Chrome or Safari: Home, Easy bag, Easy drive (GO and STOP by finger, are the buttons big enough, can a thumb hit GO while the other hand holds the tablet), results, high scores, account, comfort settings. Portrait and landscape. `Round10/touch/TABLET.md` with a table screen x orientation x PASS/FAIL and screenshots.
**E2.** Touch targets: with a ruler or the browser's inspector, list every button smaller than 44x44 px on the phone layout (390 px wide). Screenshots and exact names.
**E3.** Pinch-zoom and double-tap: does the page zoom by accident while driving? Does the browser scroll or pull-to-refresh during the drive? Does the screen go dark during a long run? Does the on-screen keyboard cover the Save score name box?
**E4.** Phone calls and interruptions: what happens to the game if the phone locks, a call comes in, or the user switches apps and returns after 2 minutes? Is the flood clock paused? Is the voice still talking?
**E5.** Touch without a mouse: can the whole game (Home through results) be used with fingers only, including the bag ticking, the shop and the sign-in form?
**Acceptance:** results on at least one real touch device; every failure listed as a bug.

---------------------------------------------------------------------
## PART F: Assistive technology beyond the screen reader (3 hours)

Round 9 asked for the NVDA/VoiceOver pass. Add these (use whatever you can borrow; say what you could not test):

**F1. Windows High Contrast / forced colours** (Settings > Accessibility > Contrast themes, for example "Night sky" and "Desert"): Home, Easy bag, Easy drive, results: is everything visible, do the buttons keep their outlines? Screenshots in `Round10/a11y/FORCED-COLORS.md`.
**F2. Magnifier and big text:** Windows Magnifier at 300%, and macOS Zoom: can a low-vision user follow the arrow and the big GO button? `Round10/a11y/MAGNIFIER.md`.
**F3. One-switch and tremor:** the car is meant to be playable with the space bar alone (hold or tap GO). Play a full Easy run with only the space bar and Enter. Then play with the mouse using only your weaker hand while shaking it slightly (simulate a tremor: click near, not on, the buttons): are any buttons too close together, any that fire on mouse-down instead of mouse-up? `Round10/a11y/MOTOR.md`.
**F4. Voice control** (Windows Voice Access or macOS Voice Control, or Dragon if available): say "click Easy mode", "click Go", "click Stop". Do the buttons have names the software can say? `Round10/a11y/VOICE-CONTROL.md`.
**F5. Captions and sound:** with sound off, can you still play (are there visible captions for every spoken line, is any information only in sound)? With sound on and the voice off? Does the voice talk over itself? Does anything flash more than 3 times a second (check the water splash, lightning, damage flash)? `Round10/a11y/SOUND-FLASH.md`.
**F6. Cognitive load:** count the number of different things on the screen at the same moment on the Easy drive HUD, and the number of decisions needed before the car moves. List what could be removed. `Round10/a11y/COGNITIVE.md`.
**F7. Eye comfort:** the page switches between dark and light every 30 seconds unless "Keep one colour theme" is on. Tell us if the switch is startling for older eyes, how a person with light sensitivity might react, and whether the setting is easy to find. `Round10/a11y/THEME-SWITCH.md`.
**Acceptance:** a ranked list at the end (`Round10/a11y/TOP-10.md`) of the 10 most important fixes with exact screen names.

---------------------------------------------------------------------
## PART G: Fact-check the seven towns (2 to 3 hours)

Each town has a short blurb and flood story in the game. Judges and players will believe it, so it must be right.

**G1.** For each of the 7 towns (Ellicott City MD, Hoboken NJ, Johnstown PA, Hyderabad Hussain Sagar, Hyderabad Musi, Chennai Velachery, Mumbai Mithi) open `public/demo/index.json` (or the Home page) and copy the one-line blurb. Fact-check every claim (dates, depth, rainfall, people affected) against an official source (NWS, USGS, NOAA, FEMA, NDMA, IMD, a state or city government, a national newspaper of record). Deliver `Round10/facts/TOWNS.md`: table with claim, verdict (correct / wrong / cannot verify), correct version, source URL, date you checked.
**G2.** Write a better 2-sentence description per town, plain English, grade 6, with one sourced number. Same file, second table.
**G3.** The data credits: list every data source the game uses (OpenStreetMap, flood levels from NOAA/USGS and others) with the licence and the exact credit text required (ODbL attribution etc.). Check the game's credit line meets each licence. `Round10/facts/LICENCES-DATA.md`.
**G4.** Flood curves: each town has a flood level curve built from real gauge data. Read `scripts/flood-curves` and the README section, then write in plain words how each curve was made and its limits: `Round10/facts/FLOOD-CURVES-EXPLAINED.md` (this answers a judge's "how accurate is the flood?").
**Acceptance:** no unchecked claim; every wrong one reported to Medhansh in a message.

---------------------------------------------------------------------
## PART H: Game feel and difficulty (3 hours)

**H1.** Play each of the 7 towns in Standard mode 3 times. Table `Round10/play/STANDARD.csv`: town, attempt, result (rescued / failed / quit), minutes, score, what killed or stopped you, did it feel fair (1 to 5), and one sentence.
**H2.** Play each of the 7 towns in Easy mode once: how long (minutes), did the car ever do something that looks silly (circles, backs up for no reason, stops for nothing), a video clip (10 s each) of every odd moment: `Round10/play/EASY-ODD/`.
**H3.** Score fairness: list 5 ways a player can get a high score cheaply (for example waiting, driving in circles, skipping the neighbour) and 5 ways a good player is punished unfairly. `Round10/play/SCORE-FAIRNESS.md`.
**H4.** Shop and coins: after 5 runs, how many coins did you have, what could you buy, was anything pointless or too expensive? `Round10/play/SHOP.md`.
**H5.** Free driving and practice valley: any fall-through-the-world, invisible walls, buildings that block roads, cars stuck? Screenshot with the town and coordinates (the position is shown on the Plan page). `Round10/play/WORLD-BUGS.md`.
**H6.** Coordinates generation: generate 10 new places from coordinates in different countries (use the box on Home). For each: seconds to build, is the road network drivable, any missing shelter, any crash. `Round10/play/COORDINATES.csv`.
**Acceptance:** at least one run of every town in both modes.

---------------------------------------------------------------------
## PART I: Content jobs (each is small, together 3 to 4 hours)

**I1. Easy-mode voice lines, extra set (English).** 12 more lines, same audio format as Round 9: `halfway` ("You are halfway there."), `slow` ("Slow and steady. You are doing well."), `turnaround` ("This road is flooded. We will take another way."), `thanks` ("Thank you for helping."), `time_ok` ("There is plenty of time."), `time_low` ("Time is getting short. Keep going."), `waiting` ("Press GO when you are ready."), `paused` ("The game is paused."), `resume` ("Back on the road."), `settings_saved` ("Your settings are saved."), `signed_in` ("You are signed in."), `score_saved` ("Your score is saved."). Folder `Round10/voice/en-extra/` with `MANIFEST.json`.
**I2. Quick-start card** (A5 printable, 24 pt): the 5 steps to play Easy mode with pictures from the how-to art: `Round10/print/quick-start-a5.pdf`.
**I3. Large-print rules page** for the Plan page printout: check your Round 9 plan design against the real Plan page in the game today and list differences. `Round10/print/PLAN-DIFFS.md`. Print the real Plan page from Chrome on Letter and A4 (Ctrl+P) and report any cut-off text, missing checkboxes, wasted pages, ink-heavy backgrounds. Screenshots of the print preview.
**I4. Alt text** for every image in the game that carries meaning: list each picture (thumbnails, illustrations, icons, bag item icons), file name, where it is shown, and a short alt text (under 100 characters), or "decorative" with a reason. `Round10/content/ALT-TEXT.csv`.
**I5. Tooltips and labels audit:** every button and icon in the game: its visible label, its accessible name (inspect), and if they differ or the name is missing. `Round10/content/LABELS.csv`.
**I6. Sound design review:** listen to all 26 game sounds in context; mark any too loud, too sudden, too scary for an older listener, or too long. Propose volume changes (dB). `Round10/content/SOUND-REVIEW.md`.
**I7. Press and Devpost visuals:** gallery images for the Devpost page: 5 images at 1920x1080 and 1280x720 with a one-line caption each (Easy mode, real towns, scoring, accounts, offline). `Round10/devpost/`. Plus a 100-word and a 300-word project description, and 10 tags.
**I8. Team page text:** a short, true "who did what" paragraph for each team member (ask each person for approval) and an honest "How AI was used" paragraph: AI assisted the code and some art; humans designed, tested with real people and reviewed. `Round10/devpost/TEAM-AND-AI.md`.
**I9. Accessibility statement and privacy note** from Round 9 (6.6 and 6.7): finish them now using what you learned in Parts B and F.
**I10. FAQ for judges at the table:** 15 short questions a judge might ask in person (printed card). `Round10/judges/TABLE-FAQ.md`.

---------------------------------------------------------------------
## PART J: Test plans for future updates (2 hours)

The game will get more changes. Give Medhansh a way to re-test quickly.
**J1.** `Round10/regression/SMOKE-10MIN.md`: a 10-minute checklist (30 steps max, tick boxes) that proves the five judging requirements still work after any change.
**J2.** `Round10/regression/FULL-90MIN.md`: the full 90-minute version with expected results.
**J3.** `Round10/regression/DEVICES.csv`: the devices and browsers worth keeping for re-tests with a column "who has it".
**J4.** A one-page "how to report a bug" template with the exact things to include (browser, mode, town, steps, screenshot, console errors) and how to open the console. `Round10/regression/BUG-TEMPLATE.md`.

---------------------------------------------------------------------
## Stretch (only when everything above is finished)
1. 8 short animated GIFs of the how-to steps (under 300 KB each, 800x500) in `Round10/art/howto-gifs/`.
2. A printable poster "How to play Evac Easy mode" (A3 and Letter, 36 pt) for the judges' table.
3. A "grandparent test" video: someone 70+ plays Easy mode with consent; 3 minutes, no coaching.
4. A glossary page of the game's words with pictures.
5. Test with a screen at 125% and 150% Windows display scaling on a 13-inch laptop.

## Order of work
1. Part A (offline, no Node), Part B (score table), and any unfinished Round 9 Part 1/2/6.1.
2. Part C1 to C3 (translation review), Part F, Part E.
3. Part D (video), Part G, Part H.
4. Part I, Part J, Part C4 to C6.
5. Stretch.

## Delivery rules
- One zip per milestone, named `Evac-Round10-FriendA-partN.zip`, with the folder layout above and `Round10/README.md` (status of every task).
- Original or properly licensed work only. Any font, sound or image from elsewhere gets a line in `Round10/LICENCES.md`.
- No real names or emails in any file. Test accounts: use an inbox you control and delete the account afterwards (tell Medhansh when).
- Delete every `QA-test` score you create.
