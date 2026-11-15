# Technical questions for judges

Draft based on local source and supplied artifact. Verify named current-branch paths before publishing.

1. **How is an address turned into a level?** Search resolves a coordinate or parses one from input. The bundle combines map and elevation data for the area before world setup. Read `src/app/search.ts` and `src/data/bundle.ts`.
2. **Where is a saved town defined?** The baked index maps its display entry to its bundle. Curve metadata lives alongside the main JSON bundle. Read `public/demo/index.json`.
3. **What does the game do offline with a new address?** New map lookup requires a network connection. The supplied offline artifact can instead open saved towns. Read the offline branch of Home search in `src/App.tsx`.
4. **Which parts of a map are real?** Map geometry and elevation come from source datasets. A projected town bundle is input to the simulation. See `src/contracts.ts` and `src/world/build.ts`.
5. **What is a shelter in the game?** The world builder selects reachable high or dry targets and can use public building points. These are gameplay destinations. Read `src/world/build.ts`.
6. **What if no connected road graph exists?** The world builder can reject a place with too few connected streets. The app can return to Home with a failure message. Read `src/world/build.ts` and `src/App.tsx`.
7. **How is the flood level chosen?** A spatial flood calculation sets access thresholds for terrain. The time curve drives changing water level, with playability calibration in setup. Read `src/world/flood.ts` and `src/world/setup.ts`.
8. **Which curves use historical gauge data?** Two supplied curves are gauge-backed proxies and five use estimates. Their metadata describes the source and limitations. Read `public/demo/*.flood.json`.
9. **What happens to a road being used during a rise?** A route is accepted only if its estimated crossing finishes before the closing time. The drive still computes depth and damage from its actual position. Read `src/world/route.ts` and `src/game/drive.ts`.
10. **Why change the modeled flood for playability?** World setup tries to retain a feasible departure window. A historically inspired shape remains part of the run where the curve supplies one. Read `src/world/setup.ts`.
11. **How does Easy mode steer?** It aims ahead on a route polyline. It periodically replans, slows for corners and uses a local obstacle check. Read `src/game/assist.ts` on the target branch.
12. **How do you stop the car driving through buildings?** The drive queries building footprints using a spatial index and tests the oncoming pose. It can reject or slide along a blocked position. Read the collision code in `src/game/drive.ts`.
13. **Is a building collision the same as a crash event?** A crash can be triggered by obstacles or world limits. A center-point footprint check is useful but covers less than every corner of the vehicle and visual asset. Read `src/game/drive.ts` and the town report.
14. **How can we test routes without 3D?** World and drive logic can run at fixed time steps independently of rendering. The local harness used a 60 Hz simulation. Read the attached town harness and `src/game/drive.ts`.
15. **What did the bot fail to do?** In Velachery it reached a shelter without boarding its first passenger during the default fixture. The failure repeated across the two tested seeds. Read `Round10B/towns/FAILURES.md`.
16. **What changes the score?** Run results include progress, safety, rescues and penalties. The compiled Results screen displays a breakdown calculated from run and bag information. Read the target scoring module and `src/App.tsx`.
17. **When are shop coins settled?** The observed client settles wallet changes after the drive results. Local balance and owned items can be persisted on the device. Read `src/game/wallet.ts` and `src/App.tsx`.
18. **What if Supabase is down?** The compiled score wrapper falls back to local reads or writes. A server sync guarantee would need further testing. Read `src/game/highScores.ts` and `src/game/supabaseScores.ts` on the target branch.
19. **Can a user send a fake score?** The client computes a score and sends it to the service. Database checks can constrain a value's form but independent verification needs a trusted run protocol. Read `src/game/supabaseScores.ts` and the schema.
20. **Who can edit a guest score?** Client requests name a row ID and can carry a user session. Actual ownership rules depend on RLS and local testing. Read `supabase/schema.sql`.
21. **How large is the Home download?** The exact offline lab transferred 1,197,235 encoded bytes of JavaScript on Home without compression. The three.js portion was 544,927 bytes in that lab. Read `Round10B/perf/RESULTS.md`.
22. **How much audio loads on town entry?** The offline benchmark counted 27 audio requests and 1,146,930 encoded bytes. Changing fetch timing can reduce initial contention, and should preserve audio fallbacks. Read `src/game/sound.ts` and the benchmark JSON.
23. **What is required for the saved offline game?** The supplied launcher serves packaged assets on loopback. The attached launcher checks for Node and the hosted cache is a separate mechanism. Read `start.bat`, `serve.mjs` and `public/sw.js`.
24. **Where is the text scaling and comfort state?** The supplied app has stored mode, contrast and motion settings plus a text-size value applied to the document. It also provides Easy-language preferences. Read `src/a11y/settings.ts`.
25. **What is still untested?** The target 201-test suite, current source UI, hosted warm-cache test, native Windows release and actual database policies need verification. The current packet records the older code prototype and the supplied binary checks. Read `Round10B/README.md`.

