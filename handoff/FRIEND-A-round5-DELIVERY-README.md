# Evac remaining-work handoff

Merge the folders into the game. The demo index retains the original three towns, so keep their existing maps and curves. Place `models/`, `icons/`, `textures/` and `ui/` under `public/` if your project serves them as static assets. The emergency JSON and weather helper are ready for the app to consume. The handoff does not change the plan or weather UI.

| Deliverable | Contents |
|---|---|
| `handoff/JUDGES-QA.md` | 30 sourced pitch answers |
| `public/data/emergency.json` | Nine country records and a fallback, with field-level citations |
| `scripts/address-suite.json` and `scripts/run-address-suite.mjs` | 80 inputs and a Node runner. See `handoff/ADDRESS-SUITE.md` |
| `public/demo/` | Four playable Indian town bundles, four estimated curves, and merged index |
| `src/data/weather.ts` and `weather.test.ts` | Open-Meteo helper and two tests |
| `models/` | Six priority vehicles and props, nine nature and animal assets, and five person variants |
| `public/audio/` | Twelve new sound files and the merged manifest. Keep the earlier audio files |
| `icons/`, `textures/`, and `ui/` | Previously verified art reused from the town pack |

## Indian demos

| Demo | Mapped building ways | Mapped road ways | Event source |
|---|---:|---:|---|
| Hussain Sagar | 3,236 | 366 | [IMD journal](https://mausamjournal.imd.gov.in/index.php/MAUSAM/article/view/6047) |
| Musi | 1,589 | 199 | [IMD journal](https://mausamjournal.imd.gov.in/index.php/MAUSAM/article/view/6047) |
| Velachery | 2,073 | 398 | [IMD rainfall report](https://nwp.imd.gov.in/NWP-CHENNAI-RAINFALL-REPORT-2015.pdf) |
| Mithi | 113 | 290 | [LBSNAA case study](https://www.lbsnaa.gov.in/lbsnaa_sub/upload/uploadfiles/files/CDM/Publication/Disaster%20Governance%20in%20India-%20Series%20-4.pdf) |

The original bundle validator accepted all four maps. Each uses a real 128 × 128 terrain grid and passed a world construction check with a connected starting node and at least one simulated shelter. The curves have 40 points each. Their rain-event timing is source-informed, and the water levels are game estimates.

## Sources and licences

- Map extracts came from the [OpenStreetMap API](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, ODbL. Terrain uses [Mapzen Terrarium tiles through AWS Open Data](https://registry.opendata.aws/terrain-tiles/). Both are credited in the game bundles.
- Flood timelines are original estimates, with official event references in each curve. Emergency and pitch text is paraphrased and cites the relevant official sources.
- [Open-Meteo](https://open-meteo.com/en/docs) supplies current weather. Credit Open-Meteo when displaying its data and check the provider terms before production use.
- Individual model and texture credits are in `MODELS.md` and `TEXTURES.md`. UI icons, logos, badges and renders are original Evac art.
- The twelve new sounds are original synthesized audio dedicated under CC0. The first sound pack retains its existing source and author credits in `public/audio/manifest.json`.

## Pending work

The address runner passed a local smoke test. A live run needs a reachable project contact for the User-Agent. The real CSV and ranking of failures are pending. The four optional demos, Spline hero scene and higher-resolution terrain comparison are also pending. The supplied data kit already uses Terrarium zoom 15, so a zoom 14 run would test a lower source resolution.
