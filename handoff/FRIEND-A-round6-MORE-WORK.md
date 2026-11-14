# Friend A, round 6: more work (about 14-18 hours of it, ranked)

Your last delivery was great: the four Indian towns, the emergency numbers, the vehicles, the sounds, the icons and the Q&A are all being merged into the game right now (the town tests pass, and the plan page now shows the **right emergency number for the country**; it used to say "911 (US)" for everywhere). Here is the next batch. **Do it in order, send each item when it is done, and stop whenever time runs out.** Items 1-5 matter most.

You also get a **fresh source zip** (`Evac-Game-Source-Latest.zip`) with the current game. Unzip it, run `npm install` then `npm run dev` and open http://localhost:5180 so you can try everything yourself.

---

## TIER 1: do these first (about 6 hours)

### 1. Play-test the game properly and send a bug list (1.5 h)
You are the first outside person to play it. **Play at least 10 full runs**, using a mix of: the 7 demo towns, and **5 real addresses you type yourself** (your own area, a friend's, a small town, a very crowded area, a place that is mostly water).
Try to break it: crash into things, drive off the road, stay still, pause and resume (Esc), mute (M), die in water, die by crashing, rescue people, buy and sell in the shop, print the plan.
**Report format (one row per bug, in a Google Sheet or `BUGS.md`):** `#`, `what you did`, `what you expected`, `what happened`, `town/address`, `browser`, `screenshot or screen recording`, `severity (1 = game-breaking, 2 = annoying, 3 = cosmetic)`.
Look especially for: the car stuck anywhere, the camera inside a building, things floating in the air, flickering textures, the flood looking wrong, text you can't read, sounds that loop or don't stop, a screen that does not appear, anything that makes you say "that's weird".

### 2. Run the live address test and send the results (45 min)
Follow `handoff/ADDRESS-SUITE.md`. Use **your own email** as the contact in the User-Agent (it stays on your machine, we don't need it). Send back the CSV and a note: **the 10 worst failures and why**.

### 3. Other browsers and slower computers (1 h)
Play one full run in **Chrome, Edge, Firefox and Safari** if you have them, and on the **weakest computer or phone** you can borrow. Note for each: does it load, does it run smoothly, any visual differences, and the frame rate (Chrome: press Ctrl+Shift+I, Performance monitor, or search "FPS meter"). The game lowers its own resolution when slow; tell us if it stays choppy. **Also test with the browser zoomed to 125% and at a small window.**

### 4. Accessibility check (1 h)
Use free tools and report, don't fix:
- **Keyboard only:** can you start a game, use the shop, pause, and print the plan with only the keyboard? Is the focus always visible?
- **Screen reader** (NVDA on Windows is free, or Mac VoiceOver): does the start screen, the shop and the plan make sense read aloud?
- **Colour contrast:** run Chrome Lighthouse (DevTools > Lighthouse > Accessibility) on the start, shop and plan screens; send the scores and the failures.
- **Colour blindness:** use a colour-blindness simulator extension and check the health bar, the water depth bar, the green and orange beacons.
- **Reduced motion:** turn on "reduce motion" in your system settings: does the game respect it?
**ChatGPT prompt:** "Here is the HTML/CSS of a screen (attach). List WCAG 2.2 AA problems with the exact element and a fix for each."

### 5. The 2-minute demo video (1.5 h)
Record with OBS or Windows Game Bar, voice-over on top. Shot list: (1) 10 s the real-world problem; (2) type an address, watch the map build; (3) the go-bag choice and the clock; (4) a drive: night, then day, rising water, a rescue; (5) the shop; (6) game over and the printed plan with the right emergency number; (7) a 10 s close (name, link, team). Keep it **under 2:00**, 1080p, captions burnt in (not everyone has sound). Use real footage only, no fake screens. Send the MP4 (under 100 MB) and the script.

---

## TIER 2: the next batch (about 6 hours)

### 6. More real flood towns (3 h)
Finish the four you left, then add more. Same recipe as before (bake, flood curve with honest ESTIMATED notes, blurb with a source, `index.json`; we set the country in the app):
`kerala-aluva` (Aug 2018), `srinagar-jhelum` (Sep 2014), `houston-meyerland` (Harvey 2017), `neworleans-ninth` (Katrina 2005), then new: `bengaluru-bellandur` (Sep 2022), `delhi-yamuna` (Jul 2023, near Yamuna Bazaar or Mayur Vihar), `dhaka-old-town` (monsoon flooding), `manila-marikina` (Typhoon Ondoy 2009), `jakarta-kampung-melayu` (Jan 2020), `ahr-altenahr` (Germany, Jul 2021), `valencia-paiporta` (Spain, Oct 2024), `brisbane-west-end` (Jan 2011).
Pick centres with **at least 100 mapped buildings**; tell us the count. Tell us which ones OSM maps thinly.

### 7. Shop upgrade art (30 min)
The shop still shows emoji for the three upgrades and the repair kit. Make **4 icons** in the same style as your go-bag icons: `raised_air_intake.svg`, `all_terrain_tyres.svg`, `reinforced_chassis.svg`, `repair_kit.svg` (plus `coin.svg`). Also 6 achievement badges to add to your 4: `badge_no_damage`, `badge_night_owl`, `badge_five_rescues`, `badge_flood_survivor`, `badge_first_run`, `badge_bought_skin`.

### 8. Effects sprites and textures (1.5 h)
All CC0 or generated by you (ChatGPT can write a Python Pillow script for each). PNG with transparency, 256 x 256 unless said otherwise, under 80 KB each:
`rain_streak.png`, `splash_ring.png`, `splash_crown.png` (water crown, 8-frame sprite sheet 1024 x 128), `foam.png` (tileable), `mud_splat.png` (3 variants), `lightning_bolt.png` (tall, 256 x 1024, branching), `cloud_puff.png` (soft, for sky), `smoke_puff.png`, `wet_darkening.png` (soft gradient), `water_droplets_normal.png` (tileable droplet normal map 512 x 512, for the car glass). Credit and licence for any you did not draw yourself in `TEXTURES.md`.

### 9. Building variety and landmarks (1.5 h)
Same model rules as before (Y up, metres, front -Z, grounded, under 400 KB, flat colours, named parts). `chawl_row.glb` (a row of low 3-storey housing with shared balconies), `bungalow.glb` (a one-storey house with a veranda), `tower_20.glb` (a 20-storey residential tower), `warehouse.glb`, `mall.glb`, `market_stalls.glb` (a row of 5 covered stalls), `bus_shelter.glb`, `footbridge.glb` (a covered pedestrian bridge, 14 m), `flyover_pier.glb` (a concrete pier with a cap, for elevated roads), `petrol_station.glb`. Simple original low-poly versions of **famous landmarks** for the demo towns, each under 1,200 triangles and clearly stylised: `charminar.glb` (Hyderabad), `gateway_of_india.glb` (Mumbai), `hoboken_terminal_clock.glb` (a clock tower, any simplified original). These add instant recognition.

### 10. More vehicles and a flying rescue (1 h)
`motorbike.glb`, `scooter.glb`, `bicycle.glb`, `cycle_rickshaw.glb`, `police_car.glb`, `fire_truck.glb`, `school_bus.glb`, `tractor.glb`, `rescue_boat.glb` (an inflatable boat, with a `wake` animation if you can), and a **`rescue_helicopter.glb`** with a spinning rotor animation clip named `rotor` (we will fly it over the city after a rescue). Wheels as separate named parts (`wheel_FL`...).

---

## TIER 3: stretch (about 4-6 hours)

### 11. Voice lines and music (1.5 h)
**Voice** (short, calm, clear): "Flood warning for your area. Leave now.", "Get to higher ground.", "Water ahead. Turn around.", "Rescue complete.", "Health critical. Slow down.", "Shelter reached. Well done." Make them with a **free text-to-speech tool whose output you may use** (for example Piper TTS, which is open source; check the voice licence) and save as `public/audio/voice_*.ogg` (mono, under 60 KB each) with the licence in `manifest.json`. **Music** (CC0 or your own): `music_menu_loop.ogg` (calm, 60 s), `music_drive_calm_loop.ogg`, `music_drive_tense_loop.ogg` (quiet, tense pulse for when health is low or the flood is high). Each under 700 KB.

### 12. Touch controls design (45 min)
Judges might open the game on a tablet or phone. Design the on-screen controls: a left and right steering pad at the bottom left, an accelerator and a brake at the bottom right, a pause button at the top. Deliver **SVG art for the buttons** (normal and pressed states), a **layout mock-up** (PNG) at 1024 x 768 and 812 x 375, and the exact sizes (minimum 56 px touch targets). We will code it from your spec.

### 13. Translations (2 h)
The pitch says "local languages". Take the player-facing text of the start screen, the go-bag (item names), the HUD, the game-over and results screens, the shop and the plan and translate it into **Hindi, Telugu, Tamil, Bengali and Spanish**. Make one JSON file per language (`public/locales/hi.json`, `te.json`, `ta.json`, `bn.json`, `es.json`) with keys that are the English text, so we can plug it in. **Ask ChatGPT to translate, then ask a native speaker you know to check the safety wording** (anything about flooding, water depth or emergency numbers must be accurate). Send a list of the strings you found (`strings-en.json`).

### 14. One-page "how it works" and the architecture picture (45 min)
A clean diagram (SVG) of: address > OpenStreetMap + terrain + (weather) > the 3D town > the flood from real terrain and gauge curves > the drive > the plan. Use only true statements; mark what is real data and what is simulated. Plus a `HOW-IT-WORKS.md` (under 300 words) for the Devpost page.

### 15. Spline hero scene (1 h, optional)
The interactive landing scene from round 4 Job 8, if you still have time.

### 16. Higher-resolution terrain note (45 min, optional)
Compare Terrarium zoom 14 vs 15 on one town (fetch time, file size, how sharp the flood edge looks). Send a note with timings and a recommendation; don't change shared code.

---

## Rules (same as always)
- **Facts must be true and sourced.** Anything reconstructed is labelled ESTIMATED.
- **Licences:** CC0 or your own original work. List every source in `README.md`, `MODELS.md`, `TEXTURES.md`.
- **Send in small batches in the order above.** Items 1 to 5 first.
- If something in the game confuses you or looks broken, that is the most useful thing you can tell us. Put it in the bug list.

## How to send things back
One zip per batch, same folder layout as the game (`public/demo`, `public/models`, `public/audio`, `public/icons`, `public/ui`, `public/textures`, `public/locales`), plus `README.md` with sources and licences, `BUGS.md` or the sheet for item 1, and the MP4 for item 5.
