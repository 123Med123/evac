# Lighthouse

Lighthouse 13.6.0 navigated to the hosted Evac Home page three times with its mobile configuration and three times with its desktop configuration. All six runs completed without a Lighthouse runtime error. Scores below are the medians on the 0–100 scale.

| Screen | Configuration | Runs | Performance | Accessibility | Best practices |
|---|---|---:|---:|---:|---:|
| Home | Mobile | 3 | 100 | 96 | 100 |
| Home | Desktop | 3 | 100 | 96 | 100 |
| First drive | Mobile and desktop | 0 | NOT TESTED | NOT TESTED | NOT TESTED |
| High scores | Mobile and desktop | 0 | NOT TESTED | NOT TESTED | NOT TESTED |

See [individual runs](LIGHTHOUSE-RUNS.json). The Home audit covered one navigation and its initial state. It did not exercise the dialogs, go-bag, drive, or Results. The first-drive measurements in FIRST-LOAD.csv and FPS.csv came from separate Playwright and CDP runs.

The offline audit still needs the actual local release. Prior testing only demonstrated that the hosted URL did not reload offline and that an already-open tab could reach the Practice valley bag.
