# Production transfer inventory

The hosted release was measured at the network boundary. Current build source maps and the exact production source tree were not available, so internal JavaScript modules are unranked. This table ranks delivered resources by encoded transfer size in the baseline run.

| Rank | Resource | Request phase | Encoded KiB |
|---:|---|---|---:|
| 1 | `/audio/siren_far.ogg` | town | 185.3 |
| 2 | `/audio/thunder_3.ogg` | town | 143.6 |
| 3 | `/assets/index-BuyKWIU2.js` | home | 142.0 |
| 4 | `/assets/three-BSvKMBWi.js` | home | 139.5 |
| 5 | `/demo/ellicott-city.json` | town | 119.6 |
| 6 | `/audio/rain_loop.ogg` | town | 114.2 |
| 7 | `/audio/water_rush_loop.ogg` | town | 109.8 |
| 8 | `/audio/thunder_1.ogg` | town | 98.9 |
| 9 | `/audio/engine_loop.ogg` | town | 78.1 |
| 10 | `/audio/splash_big.ogg` | town | 75.2 |

## Entry point

- `/assets/index-BuyKWIU2.js` started on Home and transferred 142.0 KiB.
- `/assets/three-BSvKMBWi.js` started on Home and transferred 139.5 KiB.
- `/assets/dist-fl1F2NEQ.js` started on Home and transferred 60.8 KiB.

## Next experiment

In the baseline, requests that began during town loading included about 1.12 MB of audio and 0.12 MB of town data. The go-bag took 2.25 seconds on the baseline and 8.27–8.89 seconds across the two throttled profiles. Run an A/B test where town entry fetches only critical cues and defers ambient clips. Measure the same checkpoint and the first seconds of driving to see where the cost moves. Separately, test whether the three.js transfer can be deferred on Home without extending time to the first drive.

The driving checkpoint varied between 16.94 and 18.90 seconds. Software-rendered animation callbacks averaged 2.52–2.63 per second. A hardware or quality-setting comparison is still needed to diagnose that bottleneck.
