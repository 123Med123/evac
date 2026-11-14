# Friend B, round 3: real flood curves, a sound pack, and an Ellicott City fix

Your pipeline is now in the game: typing any address builds that real neighbourhood. Thank you! The judges want **ultra realism**, so this round is about making the flood behave and sound like the real thing. Three jobs, in this order:

1. **Re-bake Ellicott City** (quick, about 20 min): the current file has an incomplete river outline.
2. **Real flood curves from real gauges** (about 1.5 h): so the water rises exactly like it did in 2018, 2012 and 1889.
3. **A CC0 sound pack** (about 1.5 h): rain, thunder, rushing water, splashes, the engine.

---

## 1. Re-bake Ellicott City (same ChatGPT chat as your pipeline)
Your own test `keeps every river outline closed` fails on `ellicott-city.json`: its water relation has **138 way members with no geometry** (it was baked before you fixed the river outlines). Hoboken and Johnstown pass.
> Re-bake `ellicott-city` with the same centre and settings, using the river-outline fix you applied to Hoboken and Johnstown, so every member of the `natural=water` relation has geometry and the outline closes. Run `data.test.ts` and confirm all tests pass. Keep it under 4 MB.

**Send:** the new `ellicott-city.json`.

## 2. Real flood curves (new ChatGPT chat)
Right now the water rises on a generic smooth curve. We want each demo town's flood to follow **the real measured water level** from its real disaster, scaled to the game.

**Exact output format, one file per town,** saved as `public/demo/<id>.flood.json`:
```json
{
  "town": "ellicott-city",
  "event": "2018-05-27 flash flood",
  "gauge": "USGS 01589000 … (exact site name and number you used)",
  "source": "https://… (the exact data URL)",
  "startISO": "2018-05-27T15:00:00-04:00",
  "minutes": 120,
  "points": [[0, 0.0], [5, 0.02], [10, 0.05]],
  "notes": "How you normalised it, and what is real versus estimated"
}
```
`points` are `[minutesFromStart, level]`. `level` is normalised so **0 = normal water level** and **1 = the event's peak**. Use 20–60 points, minutes increasing.

**Prompt to paste:**
> I need real measured water-level time series for three historic floods, to drive the flood in a game. For each, find a real public gauge record and give me the data and the exact download URL:
> 1. **Ellicott City, MD, 27 May 2018 flash flood.** USGS water data (waterdata.usgs.gov / NWIS instantaneous values) for the nearest gauge: the Patapsco River gauge near Ellicott City, or Hudson Branch if available. Gage height or discharge, at the highest time resolution available.
> 2. **Hoboken, NJ, Hurricane Sandy, 29–30 Oct 2012.** NOAA Tides & Currents water levels for The Battery, NY (station 8518750), 6-minute data.
> 3. **Johnstown, PA, 31 May 1889.** There is no gauge record. Find the best documented timeline (e.g. National Park Service or historical accounts) of when the dam failed and when the wave reached Johnstown. Build an ESTIMATED curve and say clearly in `notes` that it is reconstructed, not measured.
>
> For each: explain how to download the raw data (exact URL with parameters). Then write a small Node script (no extra libraries, Node 20 built-in fetch) that downloads it, picks the event window (about 1 hour before the rise to just after the peak), normalises it to 0..1 (baseline → peak), resamples it to 40 points, and writes the JSON in this exact format: [paste the format above]. Never invent data for the two measured events. If a download fails, tell me instead of guessing.

**Send:** `ellicott-city.flood.json`, `hoboken.flood.json`, `johnstown.flood.json`, plus the script you used.

## 3. CC0 sound pack (new ChatGPT chat)
Find real recorded sounds that are **CC0 / public domain only** (freesound.org with the CC0 filter, Pixabay sound effects, or BBC Sound Effects only if the licence allows it; check each one). Convert them to **.ogg**, with each file **under 300 KB** and the **total under 3 MB** (use Audacity, or the free online converter at cloudconvert.com).

**Exact filenames,** saved as `public/audio/<name>.ogg`:
| File | What | Loop? |
|---|---|---|
| `rain_loop.ogg` | heavy rain on a car roof / street | yes, seamless |
| `water_rush_loop.ogg` | fast-moving floodwater / a river in flood | yes, seamless |
| `engine_loop.ogg` | a small car engine idling to medium revs | yes, seamless |
| `thunder_1.ogg`, `thunder_2.ogg`, `thunder_3.ogg` | three different thunder claps / rolls | no |
| `splash_small.ogg` | tyre through a puddle | no |
| `splash_big.ogg` | car driving into deep water | no |
| `wiper.ogg` | a single windscreen wiper swipe | no |
| `door.ogg` | a car door closing (for pickups) | no |
| `wreck.ogg` | a metal crunch plus water gurgle (game over) | no |
| `siren_far.ogg` | a distant emergency siren | yes |

Also write `public/audio/manifest.json`:
```json
[{ "id": "rain_loop", "file": "audio/rain_loop.ogg", "loop": true, "volume": 0.6, "license": "CC0", "source": "https://freesound.org/…", "author": "…" }]
```

**Prompt to paste:**
> Help me build a CC0-only sound effects pack for a web game: [paste the table above]. For each sound, suggest specific search terms for freesound.org (with the CC0 licence filter) and Pixabay. Explain how to make a seamless loop in Audacity (crossfade the ends), normalise loudness to about −16 LUFS, trim silence, and export .ogg at quality 3–4 to stay under 300 KB. Then give me a checklist to verify each file's licence and fill in manifest.json.

**Send:** the `.ogg` files plus `manifest.json`.

---

## Bonus (only if everything above is done)
Bake 1–2 more famous flood towns with your pipeline, e.g. **Houston, TX (Meyerland, Hurricane Harvey 2017)** or **New Orleans, LA (Lower Ninth Ward, Katrina 2005)**. Same format and checks as before; add them to `index.json` with a fact-checked blurb and source.
