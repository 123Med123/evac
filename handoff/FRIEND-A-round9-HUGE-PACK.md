# Friend A: Round 9, the big pack (target: 8 to 12 hours, use all your ChatGPT usage)

You are Friend A (art, design, content, QA). Round 8 is merged and live. Judges now check: (1) Easy mode works for a 60-year-old, (2) the game runs with no internet, (3) high score + Supabase add/modify/delete, (4) accounts that save progress and best scores, (5) the pre-game website does not look "vibe coded". This pack is everything you can do that makes those five checks pass. **Work in the order below. Each task has an exact file name and an acceptance test. Do not rename files or change formats: the code loads files by name.**

Live game: https://evac-xi.vercel.app (use this for all testing). Source: github.com/123Med123/evac (private; Medhansh has it).

## What is already merged from your Round 8 (do NOT redo)
Atkinson Hyperlegible font (Easy mode), 7 town thumbnails, 8 how-to illustrations, empty-leaderboard, offline, saved art, favicon, 8 audio cues. Not yet used: hero art, game-over art, logos, app icon, other icons, the simple en.json strings, tokens.css (we kept our own tokens), screen-reader and WCAG docs (waiting for a real build to test).

---------------------------------------------------------------------
## PART 1: Real people tests (highest value, do first, 2 to 3 hours)

The judges want proof Easy mode works for a 60-year-old. Run real sessions.

**1.1 Recruit 5 people aged 55+** (parents, relatives, neighbours). Mix: 2 comfortable with computers, 2 not, 1 with glasses/low vision. Get verbal consent that you may write notes (no names in the files: use P1 to P5).

**1.2 Session script** (20 minutes each, in person or screen share, on https://evac-xi.vercel.app, Chrome, laptop):
1. Say only: "This is a game about escaping a flood. Please play it however you like. Say out loud what you are thinking." Do not help for 3 minutes unless they are stuck for 60 s.
2. Tasks to watch (tick done / needed help / failed + time): find and press Easy mode; pick a town; pack the bag; start the car (GO); stop the car (STOP); understand the arrow; pick up the neighbour; reach the shelter; open Comfort settings and make text bigger; sign in as a guest; find and read their score.
3. After: 5 questions (1 to 5 scale + one sentence each): was the text readable; were buttons easy to press; did you know what to do next; did the voice help; would you play again.
4. Observe and note: where they hesitated, what they clicked wrongly, what they said.

**1.3 Deliver** `Round9/tests/`:
- `SESSION-P1.md` ... `SESSION-P5.md` (task table + quotes + 5 answers)
- `SUMMARY.md` (a one-page table: task x person, then top 10 problems ranked by how many people hit them, each with a suggested fix)
- `QUOTES.md` (10 best direct quotes, anonymous, usable on the Devpost page)
**Acceptance:** at least 5 sessions; every problem in SUMMARY has a proposed fix; no real names.

**1.4 Second round of 3 people** after Medhansh fixes the top problems (he will tell you). Same files, `SESSION-P6..P8.md`, plus a `BEFORE-AFTER.md` showing task success before vs after.

---------------------------------------------------------------------
## PART 2: Full QA pass (3 hours)

Use the live site. Report every bug in the same format as your earlier BUGS.md: `ID | where | steps to reproduce | expected | actual | severity (blocker/major/minor) | screenshot name`.

**2.1 Browsers x modes matrix** `Round9/qa/MATRIX.csv`: rows = Chrome, Edge, Firefox, Safari (if a Mac is available), Chrome on Android phone; columns = Home loads, Easy mode full run in Practice valley, Standard mode full run, Pack bag, Shop, High scores save/rename/delete, Comfort settings (text size, contrast, calm, one theme), How to play guide, Sign in as guest, Sign out. Cell = PASS / FAIL(bug ID) / N/A.

**2.2 All 7 towns in Easy mode**, one full run each (pickup then shelter): `Round9/qa/TOWNS-EASY.md`. For each: did the car reach the neighbour, did it reach a shelter, any crash, any stuck moment (give time and what you saw), total minutes, score. Also run each once in Standard mode (just get to the first shelter).

**2.3 Accounts on the live site** `Round9/qa/ACCOUNTS.md` (this is judging item 4, be very careful):
- Create account with email + password (use a real inbox of yours). Is the next screen correct? Is the name shown? Does "Hi, name" appear on Home?
- Sign out, sign back in. Is progress (coins, best score) still there?
- Send an emailed sign-in link. Does the email arrive (check spam), how long, does the link bring you back signed in?
- Forgot password: does the email arrive, does the link work, can you choose a new password? (Tell Medhansh exactly what the page shows after you click the link: this flow may need an extra screen.)
- Guest: continue as guest, play a run, add an email to keep it, sign out and in with that email: is progress kept?
- Two devices: sign in on a phone and a laptop with the same account. Buy something in the shop on one; does it show on the other after reloading?
- Wrong password, empty fields, invalid email, no internet (turn Wi-Fi off): are the messages in plain English?
- Scores: save a score while signed in, open High scores, "My scores" tab: is it there? Rename it. Delete it (confirm step). Do it while signed out too.
**Acceptance:** every bullet has a result line.

**2.4 Coordinates and address search** `Round9/qa/SEARCH.csv`: test 25 inputs, columns = input, expected place, result (built / error / wrong place), seconds, notes. Include: 10 plain coordinates worldwide (cities, a village, a coast, a desert, the middle of an ocean), 5 formats (`17.385, 78.487`, `17.385 N 78.487 E`, `39.2904,-76.6122`, a pasted OpenStreetMap link, a pasted Google Maps `@lat,lon` link), 10 street addresses (3 US, 3 India, 2 UK, 2 anywhere). Note anything that takes more than 40 seconds.

**2.5 Offline** `Round9/qa/OFFLINE.md` (judging item 2): (a) Open the live site, then turn off Wi-Fi and reload: what happens? (b) Ask Medhansh for the `evac-offline.zip` release (he will send it). On a computer WITHOUT internet and ideally WITHOUT Node installed: write down what you see following only `README-OFFLINE.txt`; time from unzip to a running game; every confusing step. (c) With the internet off, play one full Easy run: do thumbnails, fonts, sounds, and voice all work? Is anything missing or broken?

**2.6 Keyboard-only and zoom** `Round9/qa/KEYBOARD.md`: unplug the mouse. Can you reach and operate every control on Home, bag, drive, results, scores, account, comfort settings, how-to? Is the focus ring always visible? Is the tab order sensible? Is anything a keyboard trap? Then browser zoom 200% and 300% on Home and Easy HUD: anything cut off or overlapping?

**2.7 Colour vision and contrast**: use the three colour-vision simulations from your Round 8 on 6 real screens (Home, Easy bag, Easy drive, Standard drive, results, scores). High contrast setting on: is every piece of text readable, every button outlined? List failures with screenshots.

**2.8 Performance on a weak computer**: if you have an old laptop, play Easy mode for 5 minutes, report frame rate feel (smooth / choppy / unplayable), fan noise, battery. Note the specs.

---------------------------------------------------------------------
## PART 3: Voice and translations (2 hours of ChatGPT/TTS + review)

**3.1 Voice recordings (English).** The game currently uses the computer's own voice. Record or generate clear, calm, slow voice lines (female or male, no accent jokes, 0.9x speed, no music). Export each as **Ogg Vorbis, mono, 22.05 kHz, 48 kbps, trimmed, normalised to about -16 LUFS**. File names exactly `<key>.ogg` in `Round9/voice/en/`:

| key | spoken text |
|---|---|
| intro | Drive to the green shelter. Press the green GO button, or the space bar, to start driving. The car steers itself. |
| left | Turn left ahead |
| right | Turn right ahead |
| arrive | Nearly there |
| stop | Stop here |
| noroad | No safe road right now. Wait here for a moment. |
| pickedup | Your neighbour is on board. Now take them to the shelter. |
| delivered | Well done. Everyone is safe. |
| arrived | You are at the shelter. You are safe. |
| bump | A gentle bump. The car is fine. Keep going. |
| water | There is water on the road. The car is slowing down. |
| lowhealth | The car is damaged. Take care. |
| voice_on | Spoken help is on. |
| bag_intro | Pack your go-bag. Tick the things you would take if you had to leave now. There is no timer. Take your time. |
Also produce `Round9/voice/en/MANIFEST.json`: `{ "key": { "file": "left.ogg", "text": "Turn left ahead", "seconds": 1.2 } }` for every file.
**Acceptance:** each file under 40 KB, under 8 seconds, no clipping, no breath noise, consistent volume. Play all 14 in a row and check they sound like one person.

**3.2 Translations of the Easy-mode text** into **Hindi (hi), Telugu (te), Tamil (ta), Bengali (bn)**. Source = `src/a11y/easyText.ts` strings and the how-to steps (8) and the Comfort settings labels. Deliver `Round9/locales/<lang>/easy.json` with the SAME keys as your `en.json` (`public/locales/simple/en.json`). Have a native speaker review (family, friend). Rules: short sentences, plain everyday words, no English words except GO/STOP when written in English letters is the local custom (list your choice in `NOTES.md`). Also produce the 14 voice lines above for Hindi and one more language of your choice (`Round9/voice/hi/`, `Round9/voice/<lang>/`) with the same manifest format.

**3.3 Reading level audit** `Round9/content/READING-LEVEL.md`: take every sentence a player reads in Easy mode (copy them from the live site) and rate each: grade level, jargon words, anything longer than 14 words. Rewrite the ones above grade 6. Keep a before/after table.

---------------------------------------------------------------------
## PART 4: Design and art (3 to 4 hours)

All art: SVG unless stated, light AND dark variants where noted, works at the sizes given, no text baked into pictures (text goes in HTML), `viewBox` set, no external fonts/links/scripts, under 40 KB each. Put in `Round9/art/`.

**4.1 Hero art for the Home page** (we have a Home with a moving gradient background; the judges said the pre-game page looked "vibe coded", so this must feel designed and calm): `hero-home-dark.svg`, `hero-home-light.svg` (1600x900, flooded street scene, readable with text on top at the left, simple flat shapes, 5 colours max from tokens.css). Plus `hero-home-mobile-dark.svg`, `hero-home-mobile-light.svg` (800x1000).

**4.2 Logo set**: `logo-horizontal.svg`, `logo-stacked.svg`, `logo-mono-black.svg`, `logo-mono-white.svg`, `logo-mark.svg` (just the symbol), `app-icon-512.png`, `app-icon-192.png`, `apple-touch-icon-180.png`, `favicon-32.png`, `favicon.ico`. **Open Graph image** `og-image-1200x630.png` and `twitter-card-1200x600.png` (title "Evac: know your way out", tagline, one screenshot-style illustration).

**4.3 Go-bag icon set.** The bag has 15 items, ids: water, food, flashlight, first-aid, medications, charger, documents, cash, whistle, clothes, pets, console, albums, laptop, unplug. Make a consistent 64x64 icon for each, `bag-<id>.svg`, two-colour (ink + accent), thick 3 px strokes, no gradients, recognisable by an older person at 48 px. Also `bag-<id>-hc.svg` (pure black and white high-contrast versions).

**4.4 Shop art**: 6 car skins as 3/4-view top-down illustrations `skin-<id>.svg` for ids classic, rescue, police, taxi, ambulance, gold (200x120). Upgrade icons `upgrade-snorkel.svg`, `upgrade-tyres.svg`, `upgrade-chassis.svg`, `consumable-repair.svg` (64x64). Coin icon `coin.svg` (32x32).

**4.5 Map markers** for the minimap and any map screen: `marker-car.svg`, `marker-shelter.svg`, `marker-neighbour.svg`, `marker-flood.svg`, `marker-home.svg` (48x48, readable on dark AND light map; different SHAPES not just colours, for colour-blind players).

**4.6 State illustrations** (400x300, friendly, calm tone, not scary): `loading-map.svg` (building the map), `slow-map.svg` (already have: check it), `error-network.svg`, `error-general.svg`, `signed-in.svg`, `signed-out.svg`, `guest.svg`, `email-sent.svg` (for "we emailed you a link"), `password-reset.svg`, `shop-empty.svg`, `all-rescued.svg`, `new-high-score.svg` (celebration, no flashing), `first-time-welcome.svg`.

**4.7 Mock-ups v2 (36 screens x 2 sizes in your Round 8 style) of the CURRENT game**, because the game has changed. Open the live site and recreate each screen as it is NOW, then add your improved version next to it with a short change list (what, why, exact CSS values from tokens). Screens: Home (signed out), Home (signed in with progress panel), Home offline, Account (sign in, create account, email link, guest, signed in, guest upgrade), Comfort settings, How to play (all 8 steps), Easy bag, Easy drive (going, turning left, arriving, water warning, no safe road), Easy results with score breakdown and Save score form, High scores (empty, with data, rename, delete confirm, My scores), Shop, Plan page. Deliver as `Round9/design/v2/<screen>-<size>.png` + `v2/INDEX.html` (works offline) + `v2/CHANGES.md` (a ranked list of the 30 most valuable changes with CSS snippets Medhansh can paste).

**4.8 Mobile layouts (375x812 and 768x1024)** for Home, Account, Scores, Easy bag, Easy drive HUD (the Easy HUD must work on a tablet in landscape 1024x768 too). Same format as 4.7: `Round9/design/mobile/`.

**4.9 Motion spec** `Round9/design/MOTION.md`: for the Home components (drifting aurora background, shiny title, blur-in tagline, count-up numbers, spotlight cards, glowing button, staggered cards) say which are kept, which should be removed or softened for a calm, senior-friendly feel, durations/easings, and the exact reduced-motion fallback of each.

**4.10 Printable evacuation plan**: design the printed page (US Letter AND A4) shown after a run: header with the player's town and date, "Your three routes" map placeholder, shelter list, go-bag checklist with tick boxes (large, 14 pt min), emergency numbers box, a "Talk to your family" section. Deliver `Round9/design/plan-letter.pdf`, `plan-a4.pdf` (sample content, black and white print friendly, 14 pt minimum body) and `plan-spec.md` with margins, fonts, sizes.

---------------------------------------------------------------------
## PART 5: Content and data (2 hours)

**5.1 Emergency numbers for more countries.** `public/data/emergency.json` has IN, US, GB, PH, BD, ID, NG, BR, AU, default. Add **Canada (CA), Germany (DE), France (FR), Japan (JP), Pakistan (PK), Nepal (NP), Sri Lanka (LK), Thailand (TH), Vietnam (VN), Mexico (MX), South Africa (ZA), Kenya (KE), New Zealand (NZ), Netherlands (NL), Italy (IT), Spain (ES), Turkey (TR), China (CN)**. Use EXACTLY the same JSON shape as the IN entry: `country, emergency, fire, police, ambulance, flood, advice[5], sources[], fieldSources{...}` (copy the structure from the existing file; every number must be checked against an official government or national disaster agency page, put the URL in `sources`; if you cannot verify a number, write `"unverified"` and tell Medhansh). Deliver `Round9/data/emergency-additions.json` (only the new keys) and `Round9/data/EMERGENCY-NOTES.md` (what you verified, where, date checked).

**5.2 "Why it matters" copy for the 15 bag items**: one plain sentence each, grade 5 reading level, no scare words, then the same in Hindi, Telugu, Tamil, Bengali. Deliver `Round9/content/bag-why.json`: `{ "water": { "en": "...", "hi": "...", "te": "...", "ta": "...", "bn": "..." }, ... }`.

**5.3 Flood safety facts card deck**: 30 short facts (one sentence + source URL) shown on the loading screen and results ("Six inches of fast water can knock you down", "Turn around, don't drown", etc.). Each: `id, text, source, region (global/US/India)`. Only facts you can source from NWS, NDMA, FEMA, Red Cross, WHO. Deliver `Round9/content/facts.json` + `FACTS-SOURCES.md`.

**5.4 Plain-English help centre**: `Round9/content/HELP.md`: 20 questions a 60-year-old may ask ("How do I make the writing bigger?", "The car stopped, what now?", "Where are my scores?", "Do I need an account?", "Does it work without internet?", "How do I turn off the voice?", "Can I play with just the keyboard?") each answered in 2 to 3 short sentences, with the exact button names as they appear in the game.

**5.5 Error message review**: collect every message a player can see when something goes wrong (sign-in errors, map too slow, offline, empty fields, can't save score). List them in `Round9/content/ERRORS.md` with a column "what the player should do next", rewrite any that are blame-y or technical, in plain English.

---------------------------------------------------------------------
## PART 6: Judges' pack and pitch (2 hours)

**6.1 One-page judges' map** `Round9/judges/JUDGES-MAP.md` AND a designed `judges-map.pdf`: a table with each judge requirement in the left column (Junior: accessibility twist for a 60-year-old; Junior: works locally with no internet; Senior: high score calculation; Senior: Supabase add/modify/delete; Drop 3: multiple logins saving progress and best scores; improved UI), and in the right columns: where to see it (button names, click path), how to prove it in 30 seconds, and which file in the repo implements it. Must be accurate to the live site: click every path yourself.

**6.2 Judge demo script (3 minutes)** `Round9/judges/DEMO-3MIN.md`: second-by-second script for a live demo with narrator lines. Plus a 90-second version and a 30-second version.

**6.3 Screenshots** `Round9/judges/screens/`: 24 clean 1920x1080 PNGs: Home (dark/light), Easy mode picker, Easy bag, Easy drive x4 states, results with breakdown, high scores, My scores, account (3 states), comfort settings, how to play, shop, plan page, Standard drive x2, and a 7-town grid. Name `NN-description.png`. Also a 6-frame storyboard for a 60-second video (`storyboard.md`, one line per frame with what to capture).

**6.4 Devpost and README text** `Round9/judges/DEVPOST-v2.md`: rewrite our Devpost description (see `DEVPOST.md` in the repo) to cover Easy mode, offline, scoring, Supabase accounts and the new design. Sections: Inspiration, What it does, How we built it, Challenges, Accomplishments, What we learned, What's next, Built with. 600 to 900 words, no hype words, one honest "limits" paragraph.

**6.5 Judge Q&A** `Round9/judges/QA-40.md`: 40 likely hard questions with 3-sentence answers. Include: Is Easy mode a different game? How did you test with older people? Why Supabase? Is user data safe (what is stored, can I delete my account)? What happens with no internet? Can someone cheat the high score? How is the score calculated? What data sources and licences? Why does the car steer itself and is that still a game? How accurate is the flood? Which parts did AI write? (Be honest: AI-assisted, humans designed and tested.) What would you build next?

**6.6 Privacy note** `Round9/judges/PRIVACY.md`, plain English, one page: what we store (email, display name, game progress, scores), where (Supabase), who can see it, how to delete it, what leaves the computer when offline (nothing). Note anything you are unsure about for Medhansh to confirm.

**6.7 Accessibility statement** `Round9/judges/ACCESSIBILITY-STATEMENT.md` (one page, honest): what is supported, what is not, how to report a problem. Then fill in `Audit/a11y/WCAG-CHECKLIST.md` from Round 8 for the REAL live build (pass / fail / not applicable per criterion, with the page where you tested). Record results in `Round9/audit/WCAG-RESULTS.md`; keep prototype results and real-build results separate as your own README says.

**6.8 Screen reader pass** (NVDA on Windows, or VoiceOver on Mac, or TalkBack): follow `Audit/a11y/SCREEN-READER.md` on the live site for Home, Account, Easy bag, how-to, and the results screen (the 3D drive itself is visual; check the HUD text updates are announced). Deliver `Round9/audit/SCREEN-READER-RESULTS.md` with every problem found (what was read, what should have been read).

---------------------------------------------------------------------
## PART 7: Stretch (only if you finish everything above)

1. A 30-second silent screen recording script and an animated GIF set for the how-to steps (8 GIFs under 300 KB each, 800x500) in `Round9/art/howto-gifs/`.
2. A printable A4/Letter poster "How to play Evac Easy mode" (large print, 24 pt) for the judges' table: `Round9/judges/poster-easy.pdf`.
3. Dark mode / light mode audit of every illustration: list any that vanish on one background.
4. A glossary page of the game's words (shelter, go-bag, flood peak) with pictures, for the help centre.
5. Test the game on a 13-inch laptop at 125% and 150% Windows display scaling: screenshots of any overlap.

---------------------------------------------------------------------
## Delivery rules
- One zip: `Evac-Round9-FriendA.zip` with the folder layout above (`Round9/tests`, `qa`, `voice`, `locales`, `content`, `art`, `design`, `data`, `judges`, `audit`). A `Round9/README.md` that lists every file and marks each task DONE / PARTLY / NOT DONE with one line why.
- Send partial zips as you go (after Part 1, after Part 2, ...). Tell Medhansh what is finished.
- Bugs that block judging (sign-in broken, game won't start, offline broken) go to Medhansh IMMEDIATELY in a message, not at the end.
- Original work or properly licensed only. Every font/sound/image from elsewhere needs a line in `Round9/LICENCES.md` (SIL OFL, CC0, or your own).
- Do not make real-person data public. Test accounts: use an email address you control and delete the account afterwards (tell Medhansh when).
- Be honest in test results. A failed test with a clear description is worth more than a made-up pass.

## Your order of work
1. Part 1.1 to 1.3 (people tests) and Part 2.3 (accounts), 2.5 (offline). These are the judging risks.
2. Part 2 rest, Part 6.1, 6.2, 6.5.
3. Part 3, Part 4.1 to 4.7.
4. Part 5, Part 6.3 to 6.8.
5. Part 4.8 to 4.10, Part 7.
