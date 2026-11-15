# Evac technical architecture

This draft was checked against the supplied offline artifact and the older full source snapshot. The source paths below give a starting point for navigation. Validate them against the target branch before including this document in the repository.

## Place data and the game world

```mermaid
flowchart LR
  A["Saved or live place"] --> B["Bundle"]
  B --> C["Prepare world"]
  C --> D["Pack and drive"]
```

The app can open a known place from the baked index or request a new location. A baked index points to a bundle describing the place, coordinates, bounds, road and building geometry, elevation, and attribution. For live locations, the app resolves an address or parses coordinates. Search can use the OpenStreetMap API with a fallback path to Overpass. Live lookup is a dependency for places beyond the baked library. The offline artifact can still match some known town names and offers the saved choices on Home.

Read the contract in `src/contracts.ts`, then follow `src/app/search.ts` and `src/data/bundle.ts`. `src/world/build.ts` projects coordinates to local metres and turns roadway geometry into a graph. The world also holds projected buildings, a terrain grid, and points that the simulation can use as shelter targets. The world is shared by placement, rendering, routing and driving logic. Keeping that representation independent of WebGL is what makes a timed simulation possible under Node.

## Flood height and routing

Flood behavior has two dimensions. A spatial calculation decides where water can reach based on terrain and existing water features. A time curve drives the changing water level. The game compares both to approximate depth and assign a time at which crossing a road stops being safe.

The stored curve metadata for a town can provide a time series. The supplied artifact normalizes the rising part of a series up to its maximum and enforces nondecreasing progress as it interpolates. In the checked build the game calibrates total rise and timing for playability. Two supplied series are gauge-backed proxies and five are estimates. The gauge input gives information about the shape of the rise. It cannot establish the exact depth on a particular road. See `src/world/flood.ts`, `src/world/setup.ts`, the seven `public/demo/*.flood.json` files and Friend A's curve report.

The route solver is an earliest-arrival graph search. It can exclude roads that will close before a vehicle exits them. The world setup searches for a reasonable window at departure and attempts to find a passenger position that supports a trip to shelter. Being feasible under route-planning assumptions is weaker than actually succeeding with physical steering, so test both layers.

## Driving and assisted steering

```mermaid
flowchart LR
  A["Passenger or shelter"] --> B["Time-aware route"]
  B --> C["Look-ahead steering"]
  C --> D["Speed and collision"]
  D --> C
```

The renderer displays the 3D town and HUD. The driving logic updates motion, health, missions and score on fixed time steps. The assisted controller chooses a passenger or shelter and periodically recomputes a route from the car's position. It samples ahead of the car on a route polyline, steers toward that point and reduces target speed around corners or near a stop. It tests short forward trajectories against blockers and can try alternate steering. A recovery rule can back the car out of a stall. Geometric collision avoidance and route planning have different constraints, which is why a route can look viable during setup and still fail during a run.

Start with `src/game/drive.ts`, `src/world/route.ts`, `src/game/assist.ts` on the target branch, and the drive screen. In the compiled artifact the pure physics loop ran at 60 Hz. With the stock car and auto control, six out of seven town fixtures delivered their first passenger. Velachery reached a shelter without first making the pickup. This check samples the car center against building footprints. Visual clipping and every possible user input sequence require separate coverage.

## Scoring and account data

The drive observes progress, safety, rescues, damage and crashes. A score computation combines run data and bag choices for the Results breakdown. The wallet logic settles earned coins and lets the player spend them in the shop. The built client can save a local score and attempts to read or save remote scores when configured. It merges reads with the local store and can fall back to local writes. The browser supplies the score, so server-side data permissions and independent verification of the score are separate problems.

Read the score computation, `src/game/highScores.ts`, and `src/game/supabaseScores.ts` on the target checkout. Then check `supabase/schema.sql` and `supabase/accounts.sql`. The client attempts to attach the logged-in user's identity and uses a user-ID filter for the Mine view. Actual authorization depends on the database grant and policy definitions. The local QA packet did not touch the remote service.

## Offline delivery and performance

The submitted standalone build has an app folder and a static Node server bound to the loopback interface. Keeping that window open keeps local files accessible to the browser. The current attachment requires an installed Node runtime. An offline-eligible hosted build has a separate service worker and a generated warm list. In the supplied build the warm list includes script chunks, audio, model and texture assets, baked places and locale JSON. Read the launcher, the warm-list generator, public service worker and offline warm-up client together before changing output chunk names.

Cold Home does not need to instantiate a renderer. The submitted build nevertheless preloads the three.js chunk. An older-source experiment splits the renderer from the entry bundle and starts its import after building the town. That reduced transferred JavaScript on Home, while our quick bag-to-driving sample became slower. Measure both phases and check that dynamically imported assets remain available during an offline reload. The supplied benchmark captures both request profiles without sending user data to a database.

