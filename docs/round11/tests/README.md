# Evac browser and launcher QA

Copy `e2e/` and `launcher/` into the repository's `tests/` directory. Copy this `playwright.config.ts` alongside them. From the repository root, install `@playwright/test` as a dev dependency, install Chromium, and run:

```sh
npx playwright install chromium
npx playwright test --config tests/playwright.config.ts
npx playwright show-report
```

The hosted game is the default target. An Easy run can take several minutes. The drive looks for a decrease in HUD distance, captures evidence roughly every 30 seconds, and fails after 90 seconds without improvement or four minutes in one leg. The town checks run serially. For existing Chrome, set `PLAYWRIGHT_CHANNEL=chrome`. For software-rendered WebGL, set `EVAC_SOFTWARE_GL=1`.

Set `BASE_URL=http://localhost:5180` once the extracted release is running. The local test aborts all external HTTP requests and confirms the completed requests came from loopback. It tests the browser experience after the launcher is already running.

Guest sign-in/out uses the public UI. Email sign-in expects a preconfirmed disposable account whose inbox you control, supplied via `QA_EMAIL` and `QA_PASSWORD`. Signup, inbox confirmation and account deletion are separate manual steps. Account tests disable screenshot and trace capture. Remove the account after testing through the maintainer's agreed workflow.

Enable `EVAC_SCORE_WRITES=1` only for an isolated dataset after confirming the current team-owned row can be edited and deleted. The test uses a random prefix per run and attempts cleanup in a finally block. If it reports cleanup failure, use the report to verify whether the test row was saved and remove it before rerunning. The write and readback selectors have not been verified in a completed results flow.

## Local launcher

From the repository root:

```sh
EVAC_RELEASE_DIR=/path/to/extracted-release node --experimental-strip-types --test tests/launcher/serve.spec.ts
EVAC_RELEASE_DIR=/path/to/extracted-release EVAC_LAUNCHER=pwsh node --experimental-strip-types --test tests/launcher/serve.spec.ts
```

The test expects `launcher/serve.mjs` or `launcher/serve.ps1`, `dist/index.html`, a switch to suppress automatic browser opening, and an override for the initial port via `PORT` or `EVAC_PORT`. Adjust those inputs to the exact release README if necessary. This sandbox did not have the new release bytes, its SHA-256, or PowerShell. Path containment was not covered by this milestone.

## Included report

Open `tests/evidence/REPORT.html` for the observed judging attempt. It is a standalone evidence page with the captured screenshots. The runner did not produce a final exportable Playwright HTML report in this environment. Open the sampled browser trace with `npx playwright show-trace tests/evidence/practice-valley-trace.zip`. The automated suite is a starting point for repository regression and release validation.
