# Friend B, round 2: two more towns + the pitch deck + the Devpost write-up

Thank you: `ellicott-city.json` and `PITCH-FACTS.md` are in the game, and it plays on real Ellicott City streets. The hackathon added required features: **score**, a **health bar** (the game ends only at 0 health), **light/dark mode auto-switching every 30 s**, and a **shop** (buy/sell upgrades and car skins). The core teammate is building those now. Your jobs, in order:

1. **Bake 2 more demo towns** with your pipeline: `hoboken` and `johnstown`.
2. **The pitch deck** (6 slides + speaker notes for a 2-minute pitch).
3. **The Devpost write-up.**
4. **A playtest checklist** for when we send you a build.

**Checkpoints:** towns within ~45 min (send them as soon as they validate), deck within ~2 h, Devpost within ~2.5 h.

---

## Task 1: two more towns (use the same ChatGPT chat as before; it knows your pipeline)
> Using my existing `scripts/bake.ts` and `src/data/*`, bake **hoboken** (Hoboken, NJ: centre on Washington St near the waterfront) and **johnstown** (Johnstown, PA: downtown near the Stonycreek/Little Conemaugh confluence). Each must pass `validateBundle`, be < 4 MB, have a 128×128 elevation grid, and have source.elevation 'terrarium'. Print the road/building/water counts. Then output an updated `public/demo/index.json` with all three towns in this exact shape:
> `[{ "id": "...", "name": "...", "blurb": "...", "file": "demo/<id>.json" }]`
> Use these blurbs, already fact-checked in PITCH-FACTS.md:
> - Ellicott City, MD: "Flash floods tore through Main Street in 2016 and 2018; in 2018 a creek rose five feet in 24 minutes."
> - Hoboken, NJ: "Hurricane Sandy's storm surge flooded 80% of the city in 2012."
> - Johnstown, PA: "In 1889 a dam failure sent a flood wave down this valley into downtown."

**Send:** `hoboken.json`, `johnstown.json` and the new `index.json`.

## Task 2: pitch deck (new ChatGPT chat)
> I'm pitching a hackathon game called **Evac** to judges in 2 minutes. Help me build a 6-slide deck (content + layout notes + speaker notes). Use ONLY the facts in the PITCH-FACTS.md I'm pasting below; never invent numbers. [paste PITCH-FACTS.md]
>
> What Evac is: you type your address, and it builds your real streets, buildings and terrain in 3D from OpenStreetMap. A flash flood rises using real elevation (a "priority flood" model: low streets fill first, and a street behind a ridge floods suddenly once the ridge is topped). You pack a go-bag against a 45-second clock (every item costs time while the water rises), then drive out while real roads go under. Water damages your car (health bar), and the game ends only when health hits 0. After you reach a shelter you keep rescuing stranded people against deadlines for points, which earn coins for a shop (upgrades like a raised air intake and all-terrain tyres, plus car skins). The scene switches between day and night every 30 seconds. At the end you get a printable evacuation plan for your real address: the safest route, an alternate route, the nearest dry shelter, a family meeting point and your missing go-bag items. Tech: React + TypeScript + three.js, time-aware routing (only uses a road if you'd get through before it floods), and a fairness calibration so every real address has an escape window.
>
> Slides:
> 1. Hook + title
> 2. The problem (2 facts max)
> 3. Live demo moment (what to show)
> 4. How it works (tech, made understandable)
> 5. The hackathon requirements, and how we turned each into a lesson (score = lives saved, health = flood damage, day/night = flash floods hit at night too, shop = preparedness purchases)
> 6. Impact + what's next + team
>
> Then write a tight 2-minute script (about 260 words) with timings, and a 30-second fallback script for if the demo breaks.

**Send:** `PITCH-DECK.md` (slide text + layout notes + script). If you have time, build the actual slides in Google Slides or Canva and send the link.

## Task 3: Devpost write-up
> Write our Devpost submission for Evac using the description above and PITCH-FACTS.md. Sections: Inspiration, What it does, How we built it, Challenges we ran into, Accomplishments we're proud of, What we learned, What's next. Be specific and honest: the flood is a simplified simulation, not a forecast, and shelters are public buildings on dry ground, not official shelters. Mention OpenStreetMap (ODbL) and Mapzen Terrain Tiles attribution. About 500 words.

**Send:** `DEVPOST.md`.

## Task 4: playtest checklist
> Write a 15-item playtest checklist for a judge-ready build of Evac: start screen, each demo town loads, go-bag timer, drive controls (arrows, Space U-turn, R repair, P autopilot), the health bar draining in water, game over only at 0 health, score and rescue missions, shop buy/sell/equip and coins persisting after a refresh, the theme flipping every 30 s, the plan page and print preview, and a laptop on a projector at 1280×720. Each item: what to do and what should happen.

**Send:** `PLAYTEST.md`.
