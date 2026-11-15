# Evac performance method

The test used the live hosted site, desktop Chrome 157.0.8103.78 on macOS, 1280 × 850, headless Chromium, and SwiftShader requested with ANGLE. Each of three profiles began in a fresh context with cache disabled and service workers blocked. Each profile ran once. Slow 4G was configured here as 150 ms latency, 1.6 Mbps downstream and 0.75 Mbps upstream. CPU slowdown was respectively 1×, 4× and 6×.

- **Home checkpoint.** From navigation through the first successful Easy mode selection with Ellicott City available.
- **Town checkpoint.** From opening Ellicott City through the go-bag accepting Drinking water.
- **Drive checkpoint.** From pressing Leave home until the Easy mode GO control is visible. This includes the introductory scene and loading. It does not isolate rendering or network time.
- **Frame sample.** About ten seconds of browser animation callbacks while holding Space. This approximates presented cadence in this test rig. It is separate from game simulation ticks, in-game graphics presets and physical-device measurements.

CSV request counts are observed starts in each phase. Bytes are CDP encoded-transfer counts for requests started during that phase and completed before its checkpoint. The bundle analysis uses the full captured run, so it can include downloads that completed after an earlier checkpoint. A checkpoint measures a player-visible usable control. It does not use Lighthouse’s metric definitions.

To repeat, import `benchmark` from `benchmark.mjs` in a script with an existing Playwright Chromium Browser. Pass a profile such as `{ name: '4x-slow4g', cpu: 4, slow: true, fps: true }` and an async callback to save the returned object. The callback receives the measured phases and a request inventory without URL query strings.
