# Friend B, round 5: make the 3D models wet, flooded and lit (a code job for ChatGPT, about 4-6 hours)

**The ask in one line:** the new 3D buildings and the car look clean and dry. We want **flood staining and night-lit windows on the building models**, and **water droplets on the car body** (plus a few more car realism touches). This is shader work in three.js. You will use ChatGPT to write it.

## Step 0: set up (15 min)
1. Unzip `Evac-Round5-Context.zip` (the source files you will edit, plus 3 sample models). Or clone the repo (the owner will add you).
2. Run the real game once so you see what we have: `npm install` then `npm run dev`, open http://localhost:5180, click **Hoboken, NJ**, press **Leave now**, then use the arrow keys. Wait for the night/day switch (every 30 s).
3. Keep these two commands green after every change: `npx tsc --noEmit -p .` (no type errors) and `npx vitest run` (51 tests pass).

## What exists today (read this before prompting)
- `src/render/realism.ts` has `addWindows(mat, night, water)`: a **onBeforeCompile** shader patch that gives the *procedural* buildings windows, night lights and a **flood waterline** (muddy brown below `uWaterY`, damp above). **Your job is to bring the same look to the GLB models**, which do not get it yet.
- `src/render/townModels.ts` loads the 8 building GLBs (`house_b`, `house_c`, `apartment_5`, `shop_row`, `school`, `hospital`, `place_of_worship`, `fire_station`), merges each by material, and draws them as `InstancedMesh`es.
- `src/render/scene.ts`: `loadCarModel()` swaps the car GLB in (the `paint` mesh gets `this.bodyMat`, a `MeshPhysicalMaterial`); `this.nightU` (1 = night) and `this.waterY` (water surface height in scene units) are the shared uniforms; `render()` runs every frame with `car.speed`, `car.depth`.
- Facts about the models (we checked): **building models have NO UV coordinates** (so effects must use world position, not textures). Windows are **one material named `Blue reflected glass`**. The car **has UVs**. Car materials: `Rescue red paint` (this becomes the skin colour), `Smoked glass` (alpha), `Tire rubber`, `Headlamp lens` and `Tail lamp lens` (emissive), `Satin brightwork`. The car also has parts named `Windshield wiper arm` and `Windshield wiper blade`.
- Units: 1 scene unit = 1 metre horizontally. Heights are scaled by `VZ = 1.5`. Scene axes: x = east, z = -north, y = up.

## Job A: flood staining on the building models (about 1.5 h)
Write `patchBuildingMaterial(material, { night, waterY })` (put it in `src/render/realism.ts`) and call it on **every material of every building model** inside `townModels.ts` (each is shared by all instances of that model).
It must, with `onBeforeCompile`:
1. **Flood waterline:** below the water surface the walls go muddy brown (`vec3(0.26,0.2,0.13)`, about 82% mix); just above it (about 1 m) they look damp (darker). Use **world** height, and compute `vWPos` with the **instance matrix** (`modelMatrix * instanceMatrix * vec4(transformed, 1.0)` when `USE_INSTANCING` is defined). This is the classic gotcha: without it every instance uses the wrong position.
2. **A ragged tide line:** add 2-3 octaves of cheap noise to the waterline height so it is not a ruler-straight stripe, plus a thin darker "high-water mark" line a little above the mud.
3. **Splash zone and grime:** a soft darkening in the bottom 0.6 m of every wall, and vertical streaks (use noise on the horizontal world position) so walls do not look brand new even when dry.
4. **Wet in the rain:** reduce roughness slightly on all walls (rain wetness), and a little more below the damp line.
5. **Roofs excluded:** only apply the stain where the normal is mostly horizontal (`abs(normal.y) < 0.9`), as `addWindows` does.

## Job B: night-lit windows on the building models (about 1.5 h)
In the same patch, for materials whose `name === 'Blue reflected glass'` (set a define or a uniform flag per material):
1. **Night:** when `uNight` is 1, a **random subset of windows glow warm** (`vec3(1.0,0.72,0.38)`), about 45%, a few cooler white/TV-blue. A window must be **one colour across the whole pane**: use the hash of `floor(worldPos * vec3(0.7, 0.33, 0.7))` so neighbouring fragments of the same window agree; check it visually and tune the cell size until each pane is consistent.
2. **Day:** keep a subtle sky reflection (a slightly brighter blue and a small spec highlight), no glow.
3. **Flicker (optional):** 1-in-20 lit windows flicker slowly like a TV. Use a time uniform shared with the water (`uTime`).
4. **Power cuts (bonus):** when the flood is above the building's ground floor (the wall is stained), **switch off the lights in the lower windows** (those below `uWaterY + 2`). Floods cut power: this is great storytelling.
5. Also give the **shop row** a warm glow under the awnings at night (the awning materials are named `Shop awning 1..4`).

## Job C: water droplets on the car (about 2 h)
In `loadCarModel()`, make a function `addRainOnGlassAndPaint(material, uniforms)` and apply it to **`this.bodyMat` (paint)** and to the **`Smoked glass`** material.
New uniforms (add them to the object that `render()` updates every frame): `uWet` (0..1, how wet the car is: ramps up over the first 20 seconds of rain), `uSpeed` (m/s), `uTime`, `uDepth` (water depth under the car in metres).
1. **Beading droplets:** a procedural droplet field: in the fragment shader use the car's **UV** (it has them) or object-space position with a cell hash to place many small drops (radius 3-12 mm). Each drop perturbs the normal like a lens (a small dome: `normal += vec3(dx, dy, 0) * k` inside the circle), adds a bright pinprick specular highlight, and slightly darkens its edge. **Density scales with `uWet`.**
2. **Running drops:** at speed, drops slide **backwards along the car** (toward +Z in model space; the nose is -Z). Offset the cell coordinates by `uTime * uSpeed * k`, stretch droplets into short streaks along that direction, and fade them with a randomised life so it does not look like a conveyor belt.
3. **Windscreen:** denser drops on `Smoked glass`; and a **wiper animation**: rotate the `Windshield wiper arm` and `Windshield wiper blade` nodes around their pivots in a sine sweep (about 1 Hz) when `uWet > 0.2`. Where the blade has just swept, **clear the drops** (pass the wiper angle as a uniform and mask drops inside the swept sector on the windscreen only).
4. **Mud splash:** below about 0.5 m on the body, blend in mud brown by `uMud` (0..1: grows each time the car drives through water deeper than 5 cm, never fully washes off). Wheels and tyres get a wet dark look.
5. **Submerged:** when `uDepth > 0.05` darken and add a water-line wet band on the lower body.

## Job D: other car realism (pick as many as time allows, about 1 h)
- **Headlight beams in the rain:** two soft additive cones (a `ConeGeometry` with a fresnel-faded shader, `depthWrite:false`) from the headlamps, visible in the rain, brighter at night.
- **Brake lights:** tail lamps brighten when braking (pass `braking` into `render()`; you may add a field to `CarPose`; update the one place that fills it in `DriveScreen.tsx`).
- **Spray:** we already have tyre spray particles; make them **kick up higher and wider with speed and depth** (`Spray.emit` in `realism.ts`).
- **Suspension:** a tiny vertical bounce from speed over rough ground (sine noise), and a squat when braking.
- **Reflections:** a cheap fake environment reflection on the paint (a `PMREMGenerator` of the existing sky colours, assigned as `scene.environment`, intensity low).

## Rules (so you do not break the game)
- **Do not change** the simulation (`src/game/*`, `src/world/*`), the data code, or any test. Rendering only: `src/render/*`, and the minimum in `src/ui/DriveScreen.tsx`.
- No new npm packages. three is **0.169.0**, plain three.js (no react-three-fiber). Shaders are patched with `onBeforeCompile` (so lighting, fog and tone mapping keep working).
- **Performance:** budget is a venue laptop with integrated graphics. No new per-frame allocations. No loops over more than 8 iterations in a fragment shader. No extra draw calls beyond a couple for the beams. Check the frame rate in Chrome DevTools (Performance) before and after: it must not drop more than about 10%.
- Both **light and dark** themes must look right (the theme flips every 30 s).
- The old look must be the **fallback**: if a patch fails to compile, the game must still run.
- Do not leave `console.log` calls behind.

## The prompt to paste into ChatGPT (attach the files from the zip)
> I am adding rendering realism to a three.js (0.169.0, plain three.js, TypeScript) flood-evacuation game. I have attached the files `src/render/realism.ts`, `src/render/townModels.ts`, `src/render/scene.ts`, `src/render/props.ts`, `src/render/buildings.ts`, `src/ui/DriveScreen.tsx`, and three sample models.
>
> Existing pattern to copy: `addWindows(mat, night, water)` in realism.ts patches a `MeshStandardMaterial` with `onBeforeCompile` to add procedural windows, night emissive windows, and a flood waterline below the uniform `uWaterY` (scene units).
>
> Task: [paste JOB A here, then separately JOB B, then JOB C, then JOB D, one job per message]. Facts you must respect: building GLBs have no UV coordinates, windows are the material named "Blue reflected glass", and buildings are drawn as THREE.InstancedMesh (so any world position in a shader must include `instanceMatrix`). The car GLB has UVs. Scene axes: x east, z = -north, y up; the car nose points -Z.
>
> Output: the complete changed functions (not snippets with "..."), exact edits showing where they go in each file, any new uniforms and where they are updated each frame, and a short note on how to tune the look (which numbers to change). Keep the fragment shader loops short and avoid per-frame allocations. Everything must still compile and fall back gracefully if the shader patch fails.

Tips for vibe-coding this:
- Do **one job per ChatGPT message**, test it in the running game, then move on. Paste any shader compile error from the browser console straight back to ChatGPT.
- To see the waterline quickly, play Hoboken or Ellicott City and drive toward the water; the stain appears as the flood rises. For a quick test you can temporarily set `this.waterY.value` to a fixed number in `scene.ts`.
- Take **before/after screenshots** of each job (day and night). We will use them in the pitch.

## What to send back
A zip with **only the changed or new files** (same folder structure), plus `CHANGES.md`: what you did per job, the uniforms you added, what is not finished, and the before/after frame rate. Send Job A + B first (the buildings), then C + D.
