# Friend A, round 8: ACCESSIBILITY + DESIGN + CONTENT + VOICES + USER TESTING (a HUGE chunk: use all your usage)

**This pack comes BEFORE round 7 (realism).** The judges added new requirements. Do this first; round 7 afterwards.

## What the judges now require (read carefully)
**Junior category (we do it too):**
1. **Accessibility twist: the game must work for a 60-year-old.** We add a NEW "Accessible mode" next to the current game. The current game is NOT replaced.
2. **It must run locally with NO internet**, from the coder's desktop (download the files, run them). Everything must work offline.

**Senior category (we do all junior items plus):**
3. A **high score calculation**.
4. A **Supabase database** where data can be **added, modified and deleted** (the owner is doing this part; you do not need to).

**Also:** the pre-game website/start screen looks "heavily vibe coded", so the owner is redesigning it using **React Bits**-style animated components.

You make the **content, design, voices, translations, art and testing** that makes the Accessible mode genuinely good for an older person. The owner and Claude write the code from your material.

---

## PART 1: Know your player: the 60-year-old (about 1 hour)
Write `a11y/PERSONAS.md` (one page): three realistic players aged 58-72 and what they need.
- **Asha, 62**, retired teacher, uses a phone and WhatsApp, reads small text with reading glasses, has never played a driving game, worries about "pressing the wrong thing".
- **Ramesh, 67**, mild arthritis (small mouse clicks and fast key presses are hard), hearing aids, prefers big buttons, slow pace, likes voice guidance.
- **Joan, 71**, uses a screen magnifier, mild colour blindness (red-green), keyboard-only because the mouse is difficult, easily startled by flashes and loud noises.
For each: goals, fears, what would make them quit, and 5 design rules that follow. Cite real guidance (WCAG 2.2, Nielsen Norman Group "Usability for Senior Citizens", W3C WAI "Older users and web accessibility"). Do not invent statistics.

## PART 2: Plain-language copy for every screen (about 3 hours)
The Accessible mode needs simpler words. **Rewrite every player-facing text** in plain English: short sentences (under 15 words), everyday words, **no jargon** ("evacuate" is fine if explained once; avoid "simulated", "arrival", "bundle"), active voice, one idea per sentence, the instruction first.
Deliver **`public/locales/simple/en.json`** with these exact keys (we code against them; add any extra keys you need and list them in `KEYS.md`):
```
mode.pick.title, mode.pick.standard.name, mode.pick.standard.desc, mode.pick.easy.name, mode.pick.easy.desc,
start.title, start.subtitle, start.address.label, start.address.placeholder, start.address.button, start.address.help, start.demo.heading, start.offline.banner, start.offline.search.help, start.shop, start.scores,
howto.title, howto.step1 ... howto.step8 (one per step), howto.next, howto.back, howto.skip, howto.start,
bag.title, bag.intro, bag.noTimer, bag.item.<id>.name and bag.item.<id>.why (all 15 items), bag.done, bag.warning.slow,
drive.intro.title, drive.intro.body, drive.goal.shelter, drive.goal.pickup, drive.goal.deliver, drive.turn.left, drive.turn.right, drive.turn.straight, drive.turn.uturn, drive.arrived, drive.water.ahead, drive.water.deep, drive.slow.down, drive.crash, drive.health.low, drive.paused.title, drive.paused.body, drive.help.button, drive.go, drive.stop,
result.title.safe, result.title.hurt, result.title.crash, result.score, result.breakdown.heading, result.plan.print, result.again, result.home,
score.line.base, score.line.safety, score.line.rescues, score.line.speed, score.line.health, score.line.bag, score.line.distance, score.line.penalty.crash, score.line.penalty.water, score.total,
leaderboard.title, leaderboard.empty, leaderboard.save, leaderboard.name.label, leaderboard.name.placeholder, leaderboard.edit, leaderboard.delete, leaderboard.delete.confirm, leaderboard.saved, leaderboard.offline.queued, leaderboard.synced, leaderboard.error,
settings.title, settings.textSize, settings.contrast, settings.voice, settings.sound, settings.motion, settings.theme.hold, settings.language, settings.reset,
offline.banner, offline.ok, error.generic, error.mapSlow, error.notFound
```
Also **`a11y/COPY-NOTES.md`**: the reading level of each screen (use a readability checker, aim for grade 6-7) and why you chose key words.
**ChatGPT prompt:** "Rewrite these interface strings for a 62-year-old who rarely plays games. Short sentences, everyday words, no jargon, tell them what to do first, reassure them that they cannot break anything. Keep any safety facts exactly accurate. Return JSON with the same keys."

## PART 3: Voice guidance recordings (about 4 hours)
Older players benefit from **spoken** guidance that works **without internet** (browser speech voices differ by computer, so we ship recordings).
1. Use a **free offline text-to-speech** whose output you may redistribute: **Piper TTS** (open source; check each voice's licence; use only voices whose licence allows redistribution) or another with a clear licence. Record each line **slowly and clearly**, calm tone, about 0.9 speed, normalised to the same loudness, **mono, .ogg, under 60 KB each**.
2. Lines (key = file name): `welcome`, `how_to_start`, `pack_now`, `bag_done`, `leaving_home`, `turn_left`, `turn_right`, `go_straight`, `turn_around`, `slow_down`, `water_ahead`, `water_deep_stop`, `pickup_here`, `person_aboard`, `shelter_ahead`, `arrived_safe`, `rescue_done`, `health_low`, `crash`, `paused`, `resumed`, `game_over`, `well_done`, `saved_score`, `offline_ok`. Keep each under 8 words where possible.
3. Languages: **English, Hindi, Telugu, Tamil, Bengali, Marathi, Gujarati, Kannada, Malayalam, Urdu, Spanish** (whatever Piper has good voices for; list the ones you could not do). Folder: `public/audio/voice/<lang>/<key>.ogg` (`en`, `hi`, `te`, ...).
4. **A native speaker must check the safety lines** (`water_ahead`, `water_deep_stop`, `slow_down`, `health_low`) for each language. Record who checked.
5. `public/audio/voice/manifest.json`: `[{ "lang":"hi", "key":"turn_left", "file":"hi/turn_left.ogg", "text":"...", "licence":"...", "voice":"..." }]`.

## PART 4: Earcons: sounds that mean something (about 1.5 hours)
Short, gentle, **non-startling** sounds (CC0 or made by you; `.ogg`, under 25 KB each), so people who cannot hear speech still get cues: `cue_left.ogg` (two rising soft tones, left channel), `cue_right.ogg` (right channel), `cue_straight.ogg`, `cue_arrive.ogg`, `cue_danger.ogg` (a soft, low double beep, **not** a siren), `cue_success.ogg`, `cue_error.ogg`, `cue_click.ogg`. **Rules for 60-year-old ears:** nothing above 4 kHz is loud, nothing sudden, peaks no louder than -12 dBFS, no high-pitched alarms.

## PART 5: Design system for the new look (about 4 hours)
The owner is redesigning the start screen and all menus. You make the design.
1. **Typography:** choose a readable, **open-licence** font pair we can bundle (so it works offline): body **Atkinson Hyperlegible** (made for low-vision readers, OFL) or Lexend; headings a friendlier display font from the OFL set (Fraunces, Outfit, or Space Grotesk, which we use now). Deliver the `.woff2` files (latin + latin-ext + devanagari + telugu/tamil/bengali if possible via Noto Sans families) in `public/fonts/` with licence files, subset to keep each under 120 KB.
2. **Colour system** as `design/tokens.json` and `design/tokens.css`: dark and light themes for **Standard** and a **High-contrast** set for **Accessible** (**WCAG AAA 7:1** for body text, 4.5:1 minimum for big text and UI borders). Include: background, surface, text, muted text, accent, danger, warning, success, focus ring (3 px, 3:1 against both neighbours). **Check every pair with a contrast checker and put the ratios in the file.** Never use colour alone for meaning (add icon + word). Verify with a colour-blindness simulator (protanopia, deuteranopia, tritanopia).
3. **Type scale and spacing for Accessible mode:** base 22 px (not 16), line height 1.6, headings 36/30/26, buttons at least **64 px high and 160 px wide**, spacing 24 px, tap targets 56 px+, one main action per screen.
4. **Mock-ups** (Figma free, or clean HTML/CSS prototypes) for: **mode picker** (the first screen: two big cards "Standard" and "Easy mode for me"), **start screen** (Standard and Accessible), **how-to-play** (8 illustrated steps), **go-bag**, **drive HUD** (Accessible: huge turn arrow, distance, simple health bar with a number, big Pause), **game over / results with the score breakdown**, **leaderboard** (rows with edit and delete), **settings**, **offline banner**, **error states**. Export PNGs at 1440 x 900 and a 1024 x 768 variant, plus a short `DESIGN-NOTES.md`.
5. **Motion spec:** which animations exist, durations (200-400 ms), easing, and the **reduced-motion version of each** (none or a simple fade). **No flashing more than 3 times per second, ever.**
6. **Icon set (SVG, currentColor, 48 x 48 viewBox, 2.5 px stroke):** arrow left, right, straight, U-turn; shelter, person, car, water drop, heart (health), speaker, speaker-off, pause, play, home, settings (gear), help (question), text-size, eye (contrast), trophy, pencil (edit), bin (delete), save, wifi-off, check, warning triangle, close. Folder `public/icons/ui/`.

## PART 6: Illustrations and hero art for the new start screen (about 3 hours)
1. **Hero illustration** (SVG, light + dark versions, under 150 KB): a calm, friendly stylised neighbourhood with a rising water line, a small car on a road and a green shelter beacon. It must look **designed, not generic AI art**: flat vector shapes, a limited palette from `tokens.json`, subtle layered depth (parallax layers as separate SVG groups named `layer-sky`, `layer-far`, `layer-mid`, `layer-near`, `layer-water`) so the owner can animate it.
2. **How-to-play illustrations** (8 SVGs, 800 x 500): (1) choose Easy mode, (2) type a place or pick a town, (3) pack your go-bag, (4) the car drives along the road for you, (5) hold the big GO button or Up arrow, (6) follow the big arrow, (7) pick up the person, (8) reach the green shelter. Warm, simple, large shapes, no tiny details.
3. **Town thumbnails** for the start screen cards: one 640 x 360 WebP per demo town (`public/thumbs/<id>.webp`): ellicott-city, hoboken, johnstown, hyderabad-hussainsagar, hyderabad-musi, chennai-velachery, mumbai-mithi. Use screenshots of the game (night + flood look good) or the Blender renders from round 7 if ready. Under 40 KB each.
4. **Empty/error/success illustrations** (SVG, 400 x 300): offline, map-slow, not-found, empty leaderboard, saved, game-over-safe, game-over-crash.
5. **Logo lockups:** `logo-horizontal.svg`, `logo-stacked.svg`, `logo-mono.svg`, `favicon.svg`, and an **app icon 512 x 512 PNG**.

## PART 7: The "How to play" guide and quick-start card (about 2 hours)
1. `docs/HOW-TO-PLAY-EASY.md`: an illustrated guide for a 60-year-old in the language and size of Part 2, 1 page.
2. **Large-print quick-start card (PDF, A4, 18-20 pt text):** the 5 steps, the 3 keys (Up/Space = go, Down = stop, Esc = pause), and "If something goes wrong: press Esc, then Resume". A second card for **how to start the game on Windows and Mac** (see Part 10 for the steps).
3. **A 90-second narrated tutorial video** (screen recording of Easy mode, slow, big cursor, captions, calm voice-over, MP4 under 80 MB): it plays inside the game's help screen, so it must work offline.

## PART 8: Real user testing with older adults (about 5 hours; this is the most valuable part)
Find **at least 4 people aged 55-75** (family, neighbours; ask permission; do not record faces without consent). Use the **Easy mode build** once the owner sends it (until then use the current game to learn).
1. **Test plan** (`a11y/TEST-PLAN.md`): 6 tasks: (1) start the game from the downloaded folder, (2) choose Easy mode, (3) pick a town, (4) pack the go-bag, (5) drive to the shelter, (6) read the score and save a name on the leaderboard. For each: success criterion and a 5-minute time limit.
2. **Session notes** (`a11y/SESSIONS.md`): per person, age range (not names), vision/hearing/dexterity notes, device, **what they said out loud**, where they hesitated, where they made mistakes, what delighted them. Record **time per task** and **errors**.
3. **Think-aloud questions to ask:** "What do you expect to happen if you press this?", "What is this screen asking you to do?", "Is any text too small or too fast?", "Was anything stressful?"
4. **Report** `a11y/FINDINGS.md`: a table of problems with **severity (1-3)**, who hit it, a **proposed fix**, and a screenshot. Then a **ranked top-10 fix list** for the owner. Include quotes.
5. **System Usability Scale (SUS)** questionnaire for each person, score it properly (SUS formula), average it.
6. Repeat the core tasks **with a screen magnifier at 200%**, **with only the keyboard**, **with Windows "high contrast"** on, and **with the sound muted**. Record what breaks.

## PART 9: Accessibility audit documentation for the judges (about 3 hours)
1. `ACCESSIBILITY.md` (the judges read this): the **Accessible mode feature list** in plain words, what each feature does, which older-user need it serves, how a judge can verify it in 30 seconds. Features to list (Claude is building them; tell us if you think anything is missing): big text, high contrast, guided driving (the car steers itself along the road), one-button driving, no timer in the go-bag, gentle difficulty, voice guidance, captions for sounds, reduced motion and no flashing, keyboard-only, pause anywhere, big on-screen buttons, simple words, step-by-step how-to-play, works offline.
2. **WCAG 2.2 checklist** (`a11y/WCAG-CHECKLIST.md`): every AA criterion that applies to our screens: pass / fail / not applicable + where, plus the AAA ones we try for (7:1 contrast, 1.4.8 visual presentation, 2.2.3 no timing, 2.3.3 animation from interactions).
3. **Screen-reader test scripts** for NVDA (Windows) and VoiceOver (Mac): exact steps and what should be announced, and the results.
4. **Automated scans:** run **axe DevTools** (free browser extension) and **Lighthouse accessibility** on every screen in both modes; save the JSON/screenshots in `a11y/scans/` and list the issues.

## PART 10: "Run it locally with no internet" instructions and a clean-machine test (about 3 hours)
The judges will download the files and run them offline. **You are the person who proves it works on a clean computer.**
1. Wait for the owner's `Evac-Offline.zip` (a built game plus a one-click launcher: `start-windows.bat`, `start-mac.command`, `start-linux.sh`, and a plain `README-RUN.txt`).
2. On a **computer that has never seen the project** (borrow one; ideally without Node installed), **turn off Wi-Fi and unplug the network**, unzip, double-click the launcher. Test on **Windows 10/11** and **macOS** (and Linux if you can). Record every step with screenshots.
3. Write **`RUN-OFFLINE-STEP-BY-STEP.md`** and a **2-page PDF with big screenshots** that a non-technical person can follow in 3 steps. Include the failure cases you met (antivirus warning, blocked script, port in use, Mac "unidentified developer") and the fix for each.
4. Run the **whole game offline in both modes**: every demo town, a typed place (the offline place finder), pause, shop, score save (it must queue offline), print the plan (Chrome print preview works offline). **List everything that does not work offline** (so we can fix it): open the browser's Network tab with the "Offline" box ticked and screenshot any red requests.
5. Test on an **old or slow computer** (4 GB RAM, no graphics card) and report load time, frame rate and whether Easy mode stays smooth.

## PART 11: Translations of the Accessible mode (about 4 hours)
Take `public/locales/simple/en.json` (Part 2) and translate it into **Hindi (hi), Telugu (te), Tamil (ta), Bengali (bn), Marathi (mr), Gujarati (gu), Kannada (kn), Malayalam (ml), Urdu (ur, right-to-left!) and Spanish (es)** as `public/locales/simple/<lang>.json`.
- Use ChatGPT, then have **a native speaker check** (family or friends); safety wording (water depth, emergency numbers, "do not drive into flood water") must be exact.
- Keep placeholders like `{n}` and `{name}` unchanged. Keep each string about the same length so the buttons still fit (tell us if a language needs more room).
- For **Urdu**: note every layout that must flip right-to-left.
- A table `LANG-STATUS.md`: language, who checked it, what is machine-translated and unchecked.

## PART 12: The compliance matrix and the pitch for the new requirements (about 2 hours)
1. **`REQUIREMENTS-MATRIX.md`:** a table of every judge requirement (including the old ones: score, health bar that ends the game only at zero, dark/light auto-switch every 30 seconds, shop buy/sell for goods and skins) and the new ones (accessibility for a 60-year-old, offline, high score, Supabase add/modify/delete): **where it is implemented, how a judge verifies it in under a minute, and the screenshot.**
2. Update the **Devpost text** and the **pitch deck** with: the accessibility story (a real older user quote from Part 8, with permission), "works with no internet", the leaderboard.
3. **A 3-minute demo video v2** (MP4 under 120 MB, captions burnt in): 30 s problem; 60 s Easy mode played by an older person (with consent) or by you, slowly; 30 s offline proof (show Wi-Fi off); 30 s the score breakdown and leaderboard; 30 s close. Send the script too.

## PART 13: Round 7 (realism art) comes after this
`FRIEND-A-round7-REALISM-ART.md` still stands. Do it **after** the parts above (it is also huge; start it only when you are done here, or when your usage allows).

---

## Priority order (if you run short, stop anywhere, but go in this order)
1. Part 2 (plain-language copy) and Part 5 (design tokens + mock-ups): the owner needs these first.
2. Part 8 (user testing) and Part 10 (offline clean-machine test): the judges care most about these.
3. Part 3 + 4 (voices and earcons), Part 6 (illustrations), Part 9 (audit docs).
4. Part 7, 11, 12, then round 7.

## Rules
- **Facts must be true; nothing invented** (no made-up statistics or quotes; user quotes need the person's permission).
- **CC0 / OFL / your own work only**; list every source and licence in `LICENCES.md`.
- **Work offline-friendly:** every font, icon, image and sound must be a **local file** in the project; nothing loaded from a CDN or Google Fonts.
- Send in **batches** in the priority order, each zip in the same folder layout as the game (`public/...`, `a11y/`, `design/`, `docs/`) with a `README.md` of what is inside and anything unfinished.
