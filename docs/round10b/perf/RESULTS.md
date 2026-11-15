# No-renderer-on-Home experiment

One cold HeadlessChrome/131.0.6778.0 run per build/profile on the same Linux software-rendering lab. Use the raw JSON for exact Chromium version and request traces. Slow 4G is 150 ms and 200,000 B/s with 4× CPU throttling. CDP counts encoded response bytes including protocol overhead. The loopback servers were uncompressed. Home ready means a saved town tile is visible, bag ready means the leave button is available, drive ready means Go in Easy or canvas and drive controls in Standard.

| Build and mode | Profile | Home JS bytes | Home ready | Town to bag | Bag to drive | Town audio bytes |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Supplied offline ZIP, Easy | Unthrottled | 1,197,235 | 0.267 s | 0.783 s | 12.865 s | 1,146,930 |
| Supplied offline ZIP, Easy | Slow 4G, CPU ×4 | 1,197,235 | 6.278 s | 12.084 s | 10.855 s | 1,146,930 |
| Older source baseline, Standard | Unthrottled | 894,974 | 0.123 s | 0.718 s | 0.976 s | 1,129,129 |
| Older source lazy prototype, Standard | Unthrottled | 235,226 | 0.143 s | 0.712 s | 1.538 s | 1,129,129 |
| Older source baseline, Standard | Slow 4G, CPU ×4 | 894,974 | 5.482 s | 11.573 s | 1.649 s | 1,129,129 |
| Older source lazy prototype, Standard | Slow 4G, CPU ×4 | 235,226 | 2.246 s | 11.565 s | 3.038 s | 1,129,129 |

The prototype removes three.js modulepreload and cuts Home JS by 659,748 bytes (73.7%) on the older source. The identical three.js chunk moves to town entry. A fast click through the bag can still incur the renderer's module evaluation on the drive transition. The candidate did **not** meet the “first drive is not slower” condition in this sample. Repeat multiple runs on the target checkout and target hardware before merging. The exact attached build and older Standard prototype measure different controls and cannot be treated as a direct before/after.

Service worker responses were bypassed, non-loopback requests from the test page were blocked, and browser offline state was emulated. The older build's weather request was blocked as expected. Some Slow 4G model transfers were still pending at the end of the observation window. Hosted service-worker warming, a fresh Windows release, and the target repository's suite were NOT TESTED. Existing offline warm.json includes the three chunk and all sound assets. Verify every new hashed lazy chunk remains enumerated after building the target repository.

The reusable benchmark is in the 02-04 patch ZIP. Run it in a fresh profile with Node 22+ and Chromium. Use the same server compression, mode, town, viewport and script options for comparable samples.
