# File an Evac bug

**ID | where | steps to reproduce | expected | actual | severity | screenshot name**

- Build version or ZIP SHA-256, app URL, operating system, browser and version
- Mode, town or non-private coordinates, account state, network state and relevant Comfort settings
- Numbered steps from Home, with the smallest sequence that reproduces the issue
- Expected result, actual result, frequency and whether reload or restart helps
- Screenshot or short clip and exact error text. Remove email, IDs, credentials, and private addresses
- Severity. Blocker prevents judging or core play. Major breaks a feature or accessibility path. Minor causes limited confusion or cosmetic damage

In Chromium, press Ctrl+Shift+J on Windows/Linux or Command+Option+J on Mac for the console. Firefox uses Ctrl+Shift+K or Command+Option+K. Copy only relevant errors. Use the Network tab to record failed requests if a request matters, and redact private query values and headers.

Example — R10-A02 | Offline Node launcher | Bind port 5520. Launch the original app. | Only the successful port opens. | Two browser launches requested. | major | launcher-results.json
