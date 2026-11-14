# Friend B, round 7: the REALISM ENGINE (water, light, shadows, reflections, ray tracing). Use all your usage on this.

**Goal:** the game must look like a real flooded city, not a toy. Today the water is a flat brown colour with a few ripples, the buildings are plain shaded boxes with painted windows, there are **no shadows, no reflections of buildings in the water, no ambient occlusion, no refraction, no foam against walls, no real sky lighting**. You will fix all of that. **This is about 8-10 hours of work. Do not stop at the first thing that looks nice: keep going down the list until your usage is gone.** Friend A is making the textures and models at the same time (their pack is called `FRIEND-A-round7-REALISM-ART.md`); you write the engine that uses them.

**Honest note on "ray tracing":** real-time hardware ray tracing does not exist in browsers on normal laptops. We get the same *look* three ways: (1) **screen-space techniques** (reflections, ambient occlusion, global illumination) that fake ray tracing every frame, (2) **real shadow maps and image-based lighting**, and (3) a **Photo Mode with a real GPU path tracer** (true ray tracing, true reflections, refraction, caustics, soft shadows, global illumination) that renders the current view in 10-60 seconds for the pitch screenshots. Do all three, in that order of value.

---

## How to work (read this first)
- Set up: unzip `Evac-Game-Source-Latest.zip`, `npm install`, `npm run dev`, open http://localhost:5180. Keep `npx tsc --noEmit -p .` and `npx vitest run` green.
- **Vibe-code with ChatGPT, one feature per message.** Paste the relevant files (`src/render/scene.ts`, `src/render/realism.ts`, `src/render/buildings.ts`, `src/render/townModels.ts`) and the error messages back into the chat. Tell it: *three.js 0.169.0, plain three.js (no react-three-fiber), TypeScript strict, one shared WebGLRenderer, instanced meshes, shaders patched with onBeforeCompile or ShaderMaterial.*
- **You may add npm packages, but pin exact versions that work with three 0.169** (check each package's peer-dependency; `postprocessing`, `n8ao`, `three-mesh-bvh`, `three-gpu-pathtracer`, `realism-effects` are the candidates). No `latest`, no carets.
- **Everything goes behind a quality setting** (see Part 8) so a weak laptop can still play. Never break the Low preset.
- **Before/after screenshots for every part:** same 3 spots (Hoboken street at night, Ellicott City main street by day, Hussain Sagar mid-flood), saved as `before/` and `after/`. We use them in the pitch and to check you.
- Do not touch the simulation (`src/game/*`, `src/world/*`) except to read from it.
- **Work in new files** (listed per part) and add the minimum hooks in `scene.ts`, so Friend A's art and our fixes don't collide.

## Contract with Friend A (so your pieces fit)
Friend A will supply **`public/materials/materials.json`** and texture sets in `public/materials/<name>/`:
```json
{ "brick": { "albedo": "brick/albedo.webp", "normal": "brick/normal.webp", "orm": "brick/orm.webp", "metresPerTile": 3.0, "tint": "#b5654a" },
  "plaster": {...}, "concrete": {...}, "glass_curtain": {...}, "roof_gravel": {...}, "asphalt_wet": {...}, "asphalt_dry": {...}, "sidewalk": {...}, "mud": {...} }
```
`orm` = R: ambient occlusion, G: roughness, B: metalness. Until they deliver, test with any CC0 texture (ambientCG) in the same layout. Water textures (`water_normal_a/b.webp`, `foam.webp`, `caustics_00..31.webp`, `flow_noise.webp`), sky HDRIs (`public/sky/*.hdr`), and decals come from them too. **Write your code to load these by name and to fall back gracefully when a file is missing.**

---

## PART 1: Water that looks like water (about 2.5 hours) → `src/render/water2.ts`
This is the biggest visual win. The flood is the whole game.
1. **Waves:** replace the flat plane with a **water mesh that has vertex displacement** using 4-6 **Gerstner waves** (different directions, wavelengths 2-40 m, small amplitudes since this is floodwater, not ocean; bigger and choppier where depth is large and the current is strong). Use a **view-dependent LOD grid** (finer near the camera) or a camera-following clipmap so close waves are smooth and the far water is cheap.
2. **Depth-based colour (Beer-Lambert absorption):** read the **scene depth** behind the water (render the opaque scene to a render target with a depth texture first, then draw water). Shallow water is see-through and takes the colour of the road or grass beneath; deeper water absorbs red then green and turns murky brown-green; very deep is dark. Add **suspended-sediment turbidity** (flood water is muddy).
3. **Refraction:** distort the scene colour behind the water by the wave normals (offset the screen UV, fade to no distortion near the shoreline to avoid halos at edges).
4. **Reflections:** **planar reflection** of the city and sky (render a mirrored camera to a half-resolution target, blur by roughness), mixed by **Fresnel** (grazing angles reflect strongly, looking down shows the bed). Distort the reflection with the wave normals. This is what makes water read as water: buildings must reflect in it.
5. **Foam:** (a) **shoreline and obstacle foam** where the water depth difference is tiny (around building bases, car, poles, kerbs), animated with foam texture and noise; (b) **wave-crest foam** from the Gerstner Jacobian; (c) **flow foam streaks** in fast water.
6. **Flow:** water **moves downhill**. Precompute a flow direction field from the terrain heights (CPU, once per town, 128 x 128 is enough) into a small texture; advect two layers of normal maps along it (flow-map technique with two phases blended, no stretching). Faster where the slope is steeper.
7. **Rain on the surface:** the existing ripple rings plus **splash circles** with the normal map, density scaled by the current rain.
8. **Lighting on the water:** sun/moon **specular glint** (GGX), **sparkle** from the normal map, and **night lights reflecting** (window glow smears downward in the reflection).
9. **Caustics** on the *submerged* geometry: use Friend A's animated caustic textures projected from above onto roads and walls under shallow water (use the depth texture to know what is under water); fade with depth. Cheap and gorgeous.
10. **Debris:** the existing floating boxes become better: use Friend A's debris models (`log`, `branch`, `bin`, planks), bobbing with the wave height (sample the same Gerstner function on the CPU).
**Acceptance:** from the chase camera, you can see the **reflection of buildings and the sky**, the road **through** shallow water, **foam along the walls**, and the water **moving in the flow direction**. Looks right at night and by day.

## PART 2: Real light and shadows (about 2 hours) → `src/render/lighting.ts`
1. **Directional shadows:** cascaded shadow maps (3 cascades) for the sun by day and a dim moon by night, **soft shadows** (PCF or VSM), tight shadow frustums that follow the car, **instanced meshes cast and receive** (buildings, props, models). Tune bias to avoid acne and peter-panning. Use `three/examples/jsm/csm/CSM` or write a simple 2-cascade version.
2. **Sky and sun:** a physically based procedural sky (Preetham or Hosek-Wilkie, `three/examples/jsm/objects/Sky`) with **time of day tied to our 30 s day/night cycle** (dusk and dawn transitions rather than a hard flip), storm-cloud darkening, and the sun direction driving the shadows.
3. **Image-based lighting:** generate the environment map from the **actual sky** with `PMREMGenerator` (re-generate when the time of day changes, not every frame), so every material gets correct ambient light and reflections. Replace the current `RoomEnvironment` stand-in. Use Friend A's HDRIs as an alternative.
4. **Local lights:** **streetlamp point lights** with warm colour and falloff, but only the 6-8 **nearest to the car** are real lights (a small pool that you move around); the rest are emissive glow sprites. **Headlight spot lights** with soft cones and shadows if the quality allows.
5. **Fog with light scattering:** height-dependent **exponential fog** that is **lit** by the sun and lamps (cheap volumetric look). Add **light shafts** (god rays) from the sun by day and **cones of light** in the rain around headlights and lamps at night.
6. **Lightning:** it should light the whole scene properly (a strong directional flash with shadows that swing) and flash the water and the sky.
**Acceptance:** buildings **cast shadows on each other and the road**, long soft shadows near dawn/dusk, lamps pool light on the wet road, headlights show beams in rain.

## PART 3: Post-processing: the "ray traced" look (about 1.5 hours) → `src/render/post.ts`
Use the `postprocessing` library (pmndrs) or three's `EffectComposer`; pin the version.
1. **Ambient occlusion:** **GTAO or N8AO** (contact darkening in corners, under eaves, where walls meet the ground, around the car).
2. **Screen-space reflections (SSR)** on the **wet road**, the **building glass** and the **car paint**: this is the "ray traced reflections" look. Roughness-aware, fade at screen edges, fall back to the environment map.
3. **Screen-space global illumination** (colour bleed from lit walls and the glowing windows onto the road). Optional: the `realism-effects` library does SSGI + SSR + temporal anti-aliasing; use it only for the **Ultra** preset.
4. **Bloom** (windows, lamps, headlights, lightning), **tone mapping** (AgX or ACES, tune exposure for night vs day), **colour grading** with a small LUT (cool rainy blue by day, warm lamps vs cold shadows at night), subtle **vignette**, **SMAA or TAA** anti-aliasing, optional **depth of field** only when the game is paused or at game over.
5. **Camera effects in rain** (optional): droplets on the lens, a slight motion blur at speed.
**Acceptance:** the wet road reflects the lamps and lit windows as streaks, corners have soft occlusion, bright things glow, the image feels cinematic, not flat.

## PART 4: Building realism: PBR materials and interior mapping (about 2 hours) → `src/render/facade.ts`
The buildings today are vertex-coloured boxes with a procedural window pattern. Upgrade `buildBuildingGeometry` output and the GLB building materials:
1. **PBR facades with no UVs:** the building geometry has no UV coordinates, so use **world-position (box/triplanar) mapping** in the shader: pick the facade texture from `materials.json` (brick, plaster, concrete, ...) per building by a stable hash, scale by `metresPerTile`, blend with the per-building tint, apply the **normal map** and **ORM** (ambient occlusion, roughness, metalness). Walls at different heights should not show tiling repeats: break them with a large-scale noise tint (macro variation).
2. **Interior mapping for windows:** the single biggest realism trick for night. Each window shows a **fake room behind the glass** (a simple box ray-cast per fragment: floor, ceiling, back wall, side walls with a few cube-map-like textures from Friend A: warm lamp room, TV-blue room, dark room, curtains), parallax correct as the camera moves. Glass gets **Fresnel reflection** of the sky/environment on top, so by day windows are reflective and by night they glow with rooms behind.
3. **Window frames and sills with depth:** parallax occlusion or a cheap **inset** (darken a frame, offset the glass plane) so windows don't look painted on. Add **floor-slab ledges**, **string courses** and **cornices** with the normal map or a few extra vertices in `buildings.ts`.
4. **Roofs:** gravel/tar texture, **parapet** detail, rooftop clutter (water tanks exist; add AC units, vents, antennas from Friend A's models as instances).
5. **Weathering:** **ambient-occlusion gradient** at the base, **rain streaks** under sills (a vertical noise texture), **grime**, **moss/stain** on the north side, **peeling paint** patches (a mask texture); and the existing **flood waterline** upgraded to a *textured* mud tide line (use Friend A's `mud` set), with wet-darkening above it.
6. **Wetness:** during rain, lower roughness and darken albedo on all surfaces, more at the base; puddle-fresh look on horizontal surfaces.
7. **Apply the same material system** to the 8 GLB building models in `townModels.ts` (those have no UVs either) and to the new ones Friend A is adding.
**Acceptance:** from the chase camera, the facades have visible brick/plaster detail with depth, windows show lit rooms at night and sky reflections by day, nothing looks like a flat painted box.

## PART 5: Roads, ground and the car (about 1 hour) → `src/render/ground.ts`
1. **Asphalt:** PBR texture + normal map, **wet roughness** that varies with a **puddle mask** (noise), cracks and patches, **manhole covers and drains** as decals, **zebra crossings** and **lane arrows** decals at junctions (we have centre lines already).
2. **Sidewalk and kerb:** a raised sidewalk strip with a kerb edge along roads (a thin extra mesh), with its own texture.
3. **Terrain:** a PBR grass/dirt/mud blend by slope and wetness (splat mapping from the heights), plus **grass cards** or a fine noise on the near ground; flooded fields turn to mud.
4. **Car:** the paint gets a **clear-coat reflection from SSR and the sky**, wet tyres, **dynamic puddle splash decals** under the wheels, **dirt accumulation**, **windscreen refraction**, headlight **lens flare**. Interior lights at night. Keep Friend B's rain-on-glass.
5. **Shadow and contact:** a soft **blob/contact shadow** under the car and props so nothing floats.

## PART 6: Atmosphere and weather (about 45 minutes) → `src/render/weather.ts`
- **Rain:** replace the line-segment rain with a **particle/sprite system** with depth (near drops big and streaky, far drops fine), wind slant that follows the real wind from Open-Meteo, and rain intensity from the real rainfall (`weather.rainMmPerHour`).
- **Clouds:** a layered cloud dome (we have fbm clouds): add **parallax layers** moving with the wind, and darkening toward the storm peak.
- **Lightning:** branching bolts (Friend A's `lightning_bolt.png`) with a delayed thunder (exists).
- **Mist** over the water near the ground, thicker at the peak.
- **Puddle splashes** on the road from the rain (small ring sprites, instanced).

## PART 7: Photo Mode with a real path tracer (about 2 hours) → `src/render/photoMode.ts`
**This is true ray tracing.** Use `three-gpu-pathtracer` (+ `three-mesh-bvh`, pin versions).
1. A **P key** (and a "Photo" button in the pause menu) freezes the game and switches to **Photo Mode**: it builds the path-tracer scene from the current visible scene, converting our special materials to path-tracer-friendly ones: **water → transmissive physical material (IOR 1.33) with absorption**, glass → transmissive, paint → clear-coat, windows → emissive at night. Skip the sky dome and particle effects.
2. It **progressively renders** (shows noisy, then clean) with **bounces ≥ 5**, soft sun/moon shadows, **real reflections of buildings in the water**, caustics-like light, colour bleeding. Show a progress bar (samples) and a "Save PNG (4K)" button (downscale to 1080p too) and "Exit photo mode".
3. A free camera in Photo Mode (orbit around the car with the mouse, zoom, and a depth-of-field slider).
4. **Must not break the game on low-end GPUs:** only offer Photo Mode on desktops with WebGL2 and enough memory; wrap in try/catch and show a friendly message if it fails; **free all path-tracer memory on exit**.
**Acceptance:** we can capture 4K screenshots of a flooded Hoboken at night that look like a film still. These are the pitch hero images.

## PART 8: Quality presets, performance and a benchmark (about 1 hour) → `src/render/quality.ts`
- **Presets:** Low (no shadows, no post, simple water), Medium (shadows, AO, bloom, planar reflection at quarter res), High (everything, SSR), Ultra (SSGI + TAA). **Auto-detect** a sensible default from the GPU (`renderer.capabilities`, `WEBGL_debug_renderer_info`) and **the existing adaptive-resolution governor** keeps working on top. A **Quality** selector in the pause menu (and `?quality=low` in the URL).
- **Benchmark:** a hidden key (B) that runs a 20 s scripted fly-through and prints average and minimum FPS and the preset, so we can measure on the judges' type of laptop.
- **Budget:** Medium must hold **45+ fps at 1280 x 720 on an integrated GPU** (Intel Iris / Apple M1). Report the FPS of each preset on your machine.
- **Memory:** dispose every render target and geometry you create; no leaks after 10 restarts of the game.

---

## Rules
1. Don't change gameplay or the tests. Rendering only.
2. Every effect has a **fallback** if a texture or extension is missing, and is **toggled by quality**.
3. **No new per-frame allocations**, no loops over many items in fragment shaders, no readbacks from the GPU in the main loop.
4. Light and dark themes both must look right (the theme flips every 30 s; make the flip a smooth dusk/dawn crossfade).
5. Keep a `REALISM-NOTES.md` listing every effect, its cost in ms on your machine, its preset, and the knobs to tune.

## What to send back (in stages, don't wait for the end)
1. After **Part 1 + 2**: zip of changed files + before/after screenshots. 
2. After **Part 3 + 4**: same. 
3. After **Part 5 to 8**: same, plus `REALISM-NOTES.md`, the FPS table, and 5 path-traced 4K hero stills from Photo Mode (Hoboken night, Hoboken day flood, Ellicott City, Hussain Sagar night, Mumbai Mithi).
Each zip contains **only changed or new files in the same folder structure**, plus a short `CHANGES.md`.
