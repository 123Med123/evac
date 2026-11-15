# How the seven flood curves were made

A curve tells the game how the water rises over time. The map combines this curve with sampled ground heights and rules for how water reaches a cell. A point on a historical gauge is a reading at that station. It does not tell us the water depth at the player's street. A scenario illustrates decisions. Follow local warnings and official routes in a real flood.

| Map | Starting data | What the game changes |
| --- | --- | --- |
| Ellicott City | USGS 01589025, downstream proxy, May 27 2018. Archive starts its pre-rise baseline at 11.52 ft and records a 27.15 ft crest. | Baseline-adjusted and rescaled. The script keeps the second crest and interpolates between observations. |
| Hoboken | NOAA 8518750, The Battery, six-minute observations during Sandy. Observed crest 4.284 m relative to mean lower low water. | Uses the predicted tide at the start as a fixed baseline. The Battery is a regional proxy and the observed tide was already rising at the start. |
| Johnstown | NPS records the dam failure around 3:10 p.m. and arrival near 4:07 p.m. on May 31 1889. | Reconstructed timing, assumed peak and recession. No gauge samples. |
| Hussain Sagar | IMD account of extreme rain in Hyderabad on Oct 13 2020. | Rainfall gives historical context. In-game lake depths, peak timing and rise are estimated. |
| Musi River | Same Hyderabad IMD event account. | Shares a city-wide timing proxy, with no Musi gauge trace at the game location. |
| Velachery | IMD account of the early-Dec 2015 Chennai rain episode. | Estimated time and depth. The curve contains no Velachery gauge or reservoir discharge records. |
| Mithi River | LBSNAA describes moderate rain from 11:30 and very heavy rain at 14:30–17:30 on July 26 2005. | First anchors use storm timing. The crest and plateau are estimated. |

Verified against the seven `*.flood.json` files in the supplied ZIP. The available source includes `scripts/flood-curves/build-flood-curves.mjs` and `scripts/build-estimated-india-curves.mjs`. Suggested pitch wording: “Two towns use scaled gauge observations from nearby stations. Five use historical event timing and estimated water curves.” 
