# Friend B, round 4: India + more real floods + live weather + testing (about 7-9 hours, in priority order)

Your pipeline, flood curves and sounds are all in the game now (the real gauge curves drive the water; the real audio plays). The judges can type any address. Round 4 makes it **great for Indian places** and adds the real facts, real weather and a test net. Do the jobs **in this order** and send each one when done.

Reminder of the file formats from your earlier rounds (towns: `Bundle` JSON in `public/demo/<id>.json`, listed in `public/demo/index.json`; curves: `public/demo/<id>.flood.json`). Keep every file **under 4 MB**.

---

## Job 1: Bake 8 more demo towns (about 2.5 h)
Each one is a **famous real flood**, so the game can say "this really happened". For each: bake with your pipeline (radius about 600 m, the centre noted below), validate with `data.test.ts`, write a **fact-checked** blurb (one sentence, with a source URL), and add it to `index.json`. Also make its `<id>.flood.json` curve (job 2).

| id | Place and centre (check on OSM) | The real event |
|---|---|---|
| `hyderabad-hussainsagar` | Near Hussain Sagar / Tank Bund, Hyderabad | Oct 2020 Hyderabad floods |
| `hyderabad-musi` | Along the Musi river near Chaderghat / Moosarambagh | 2020, and the Musi floods of 2000 and 1908 |
| `chennai-velachery` | Velachery, Chennai | Dec 2015 Chennai floods |
| `mumbai-mithi` | Near the Mithi river at Kurla / BKC, Mumbai | 26 July 2005 Mumbai floods |
| `kerala-aluva` | Aluva town near the Periyar river, Kerala | Aug 2018 Kerala floods |
| `srinagar-jhelum` | Along the Jhelum near Lal Chowk, Srinagar | Sep 2014 Kashmir floods |
| `houston-meyerland` | Meyerland, Houston TX | Harvey, Aug 2017 |
| `neworleans-ninth` | Lower Ninth Ward, New Orleans | Katrina, Aug 2005 |

**If the geocoder or the map misses a place**, use the lat/lon of the OSM node directly. **Note:** some Indian areas have thin building data on OSM (that's real). Choose a centre where at least 100 buildings are mapped; check the count and tell me the number.

## Job 2: Real flood curves for those towns (about 2 h)
Same format as `ellicott-city.flood.json` (40 points, `[minutes, 0..1]`, honest `notes`). Sources to try, and **mark anything reconstructed as ESTIMATED, as you did for Johnstown**:
- Houston: USGS gauge data on Brays Bayou at Houston / Meyerland (Harvey).
- New Orleans: NOAA tide station data near Lake Pontchartrain, Aug 29 2005 (some gauges failed in the storm; say so).
- Hyderabad / Chennai / Kerala / Mumbai / Srinagar: Central Water Commission and **India-WRIS** (indiawris.gov.in) river gauge data, IMD rainfall pages, and the CWC flood bulletins. Public data often isn't machine-readable; if you can't download a clean series, **build an estimated curve from the documented timeline (when the rain started, when it peaked) and label it ESTIMATED. Never invent measured data.**

**Prompt to paste:**
> I need a documented water-level or rainfall timeline for [EVENT] at [PLACE]. Find the best public sources (government gauge data first: India-WRIS, CWC, IMD, USGS, NOAA; otherwise news and official reports with timestamps). Tell me exactly what is measured and what is not. Then write a Node 20 script (no libraries) that outputs 40 points of [minutesFromStart, level 0..1] in the JSON format I give you; if only a rough timeline exists, mark the output ESTIMATED in the notes and say what each point is based on.

## Job 3: A test net for the live address search (about 1.5 h)
We found problems on Indian addresses (detailed addresses like "Flat 402, Sai Heights, Andheri West" can't be geocoded; some areas have few mapped streets). Build a test harness so we **know** what works:
1. Write `scripts/address-suite.json`: **80 realistic addresses**: 40 Indian (Hyderabad x8, Mumbai x6, Delhi x5, Bengaluru x5, Chennai x4, Kolkata x4, Pune x3, small towns x5), 25 US, 15 from elsewhere (UK, Philippines, Bangladesh, Indonesia, Nigeria, Brazil). Mix the styles: house number + street, a landmark, a neighbourhood only, a pincode, a "near X" style, a colony or sector name.
2. Write `scripts/run-address-suite.mjs` (Node 20, no libraries; it calls Nominatim at **1 request per second** and sets a User-Agent with your own contact; it does **not** need the browser). For each address: geocode it, fetch OSM from `https://api.openstreetmap.org/api/0.6/map?bbox=...` for a 500 m box, and record: found or not, the number of roads and buildings, the HTTP status, the time. Write `address-suite-results.csv`.
3. Send me the CSV and a short note listing the **10 worst failures with the reason**. (I'll fix the app for them.)

## Job 4: Real current weather (about 1 h)
New file `src/data/weather.ts`: `fetchWeather(lat, lon, signal?)` → `{ rainMmPerHour, windKmh, cloudPercent, isDay, temperatureC, observedAt }`, from **Open-Meteo** (`https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&current=precipitation,wind_speed_10m,cloud_cover,is_day,temperature_2m`): free, no key, CORS-friendly. Handle failure by returning `undefined` (never throw). Add a test that mocks `fetch`. Follow the style of your other data files (the same error helpers). **Privacy:** send only the rounded coordinates (2 decimals), nothing else. I'll use it to scale the rain in the game to the real weather at that place, and show "Real weather now: ..." on the start screen.

## Job 5: Emergency contacts and checklists by country (about 1 h)
For the printable plan I need correct local info. Write `public/data/emergency.json`:
```json
{ "IN": { "country":"India", "emergency":"112", "flood":"NDMA helpline 1078 / state SDMA", "fire":"101", "ambulance":"102 / 108", "police":"100 / 112", "radio":"All India Radio", "advice":["…5 official bullets…"], "sources":["https://…"] },
  "US": { … 911, FEMA, Ready.gov … }, "default": { … 112 … } }
```
Do **IN, US, GB, PH, BD, ID, NG, BR, AU, default**. Each number and each advice bullet must have an **official source URL** (NDMA, FEMA, ready.gov, gov.uk...). Verify each; **if you aren't sure of a number, leave it out** rather than guessing.

## Job 6: More sounds (about 1 h)
Same rules as the first pack (CC0 only, `.ogg` quality 4, each under 300 KB). New files in `public/audio/`, added to `manifest.json` with the license, source, author: `wind_loop.ogg`, `city_night_ambience_loop.ogg`, `crickets_loop.ogg` (night, dry area), `ui_click.ogg`, `coin.ogg` (for shop purchases), `success_jingle.ogg` (rescue complete), `level_up.ogg`, `alarm_phone.ogg` (an emergency alert tone, not a real broadcast tone), `car_horn.ogg`, `branch_crack.ogg`, `glass_break.ogg`, `heartbeat_loop.ogg` (for low health).

## Job 7: The judges' Q&A (about 1 h)
Write `handoff/JUDGES-QA.md`: **30 likely questions with strong honest answers**, grouped: Problem (is this real?), Tech (how does the map generation work? what's real data and what's simulated?), Fairness (is the flood realistic?), Game design (why a go-bag?), Safety/ethics (privacy, accuracy disclaimers), Scale (what's next?), Team. Keep each answer under 60 words, and **say clearly what is simulated vs real**. Examples I need covered: "Is the flood model scientifically accurate?" "Why do some places look empty?" "What if OpenStreetMap is down?" "How does it handle Indian addresses?" "What data leaves the browser?"

## Job 8 (stretch): higher-resolution terrain
Our elevation is a 128 x 128 grid (about 8 m per cell at 1 km), from Terrarium tiles. Try fetching zoom 14 (instead of 13) and report whether the flood looks sharper and the fetch time. Also prototype `https://api.opentopodata.org/v1/srtm30m` as a fallback. Don't change shared code; send a note with timings and a recommendation.

---

## What to send back
One zip with: new `public/demo/*.json` and `*.flood.json`, an updated `index.json`, `public/audio/*` and `manifest.json`, `public/data/emergency.json`, `src/data/weather.ts` (+ test), `scripts/address-suite.json`, `scripts/run-address-suite.mjs`, the results CSV, `handoff/JUDGES-QA.md`, and a `README.md` listing **sources and licences for everything**. Send Jobs 1 and 3 first.
