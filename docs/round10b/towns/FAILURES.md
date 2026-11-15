# Town acceptance runs on the exact supplied offline artifact

Run the 03 harness separately from production. It checks the supplied app bundle hash and exposes its world, physics and building queries in a temporary module with React startup removed. The fixture uses the Easy timing multiplier (1.8), auto assist, stock car, zero packing delay, Go after boarding, a 60 Hz step, and a 360-second cap. It checks boarding, rescue delivery, any chase over 15 seconds with less than one metre of progress, and whether the car center enters a building. It reports collisions separately.

- **Chennai / Velachery fails on seeds 1729 and 42.** The first shelter is reached at 66.70 simulated seconds. The passenger never boards within 360 seconds. The initial neighbour route exists at the controller's 6 m/s planning speed and the initial depth check passes (0 m at the selected neighbour). The selected neighbour is near local XY (2.1, −233.8 m). Inspect replanning during the approach and whether passing a shelter first causes auto mode to wait before pickup. Exact reason remains unverified. Do not alter the historical map or curve before tracing the assist decision.
- **Mumbai / Mithi passes with one collision.** Delivery is at 148.27 seconds on both seeds, with no sampled car-center entry into a building. Collision event could be an obstacle or map boundary. No zero-collision claim.
- **Five other shipped towns and the practice valley pass on both seeds.** The eight-case run takes about three seconds in the lab.

The two seeds gave identical results. Parts of route selection are deterministic from the map coordinates, so these two runs are a reproducibility check and do not establish broad robustness. Round 9 towns and the target source-level Vitest integration are NOT TESTED.

## Velachery follow-up

The default bot got within 17.92 m of the original passenger. At 66.70 s the first shelter triggered the controller's wait state, and by 75.75 s the controller was targeting shelter instead of the passenger. A separate run simulating Go again at a shelter before the pickup removed that first wait. It boarded the passenger at 204.88 s and still had no delivery by 360 s. See RESUME-DIAGNOSTIC.csv. Resume is an improvement in this fixture, and the underlying rescue route still needs a fix.
