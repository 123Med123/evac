# Friend A, round 7: the REALISM ART (PBR materials, better buildings, water textures, skies, decals). Use all your usage on this.

**Goal:** the buildings and the water need **MUCH more realism**. Friend B is writing the new rendering engine (real shadows, reflections, refraction, ambient occlusion, ray-traced Photo Mode; their pack is `FRIEND-B-round7-REALISM-ENGINE.md`). **An engine is only as good as the art you feed it.** You make that art: physically based material sets, much more detailed building models, water textures, skies, decals, and path-traced hero renders. **This is about 8-10 hours. Keep going down the list until your usage is gone; send in batches.**

**The best part for you:** at the end you also make the **path-traced (Cycles) hero images** of our flooded towns in Blender for the pitch. 

---

## How to work
- You can use **Blender** (free; ChatGPT can write Python scripts for almost everything below), **Spline**, **Materialize / Substance-free tools** (Materialize and Material Maker are free), and **CC0 libraries**: **ambientCG.com, Poly Haven (polyhaven.com), Kenney.nl, Quaternius, 3dtextures**. Only **CC0 or your own work**; record every source in `LICENCES.md` (file, source URL, licence).
- **Texture rules:** tileable, **1024 x 1024** (use 2048 only for hero items), saved as **WebP** (quality 85), **sRGB for albedo, linear for normal/ORM**. Keep each set under 600 KB total. Naming and layout are fixed (see "The contract" below) because Friend B's code loads them by name.
- **Model rules (same as always):** `.glb`, Y up, 1 unit = 1 metre, front -Z, grounded, **now with UV maps** (a second UV set `UV2` for baked ambient occlusion where you can), **under 600 KB each**, compressed with **meshopt or Draco** (Blender's glTF exporter has a "Compression" option) and textures embedded as WebP/KTX2 if possible.
- Test everything in the real game: unzip `Evac-Game-Source-Latest.zip`, `npm install`, `npm run dev`.
- Send each tier as soon as it is done. Tier 1 first.

## The contract with Friend B (do not change the names)
```
public/materials/materials.json
public/materials/<set>/albedo.webp    (colour, sRGB)
public/materials/<set>/normal.webp    (OpenGL-style normal map, linear)
public/materials/<set>/orm.webp       (R = ambient occlusion, G = roughness, B = metalness, linear)
public/water/water_normal_a.webp, water_normal_b.webp, foam.webp, flow_noise.webp, caustics_00.webp ... caustics_31.webp
public/sky/overcast_1k.hdr, storm_1k.hdr, dusk_1k.hdr, night_1k.hdr
public/decals/*.webp
public/interiors/room_*.webp
```
`materials.json` entry: `"brick": { "albedo": "brick/albedo.webp", "normal": "brick/normal.webp", "orm": "brick/orm.webp", "metresPerTile": 3.0, "tint": "#b5654a" }`.
Material sets we need (each with albedo + normal + orm): `brick_red`, `brick_yellow`, `plaster_cream`, `plaster_white`, `plaster_ochre`, `plaster_pink`, `concrete_clean`, `concrete_stained`, `concrete_board`, `stone_block`, `glass_curtain` (a window grid with reflective glass), `roof_gravel`, `roof_tile_terracotta`, `roof_tile_slate`, `roof_metal_corrugated`, `asphalt_dry`, `asphalt_wet`, `asphalt_cracked`, `sidewalk_concrete`, `kerb_stone`, `grass`, `dirt`, `mud_flood`, `gravel`.

---

## TIER 1: PBR material library (about 2.5 hours)
1. **Build the 24 material sets above** (download the best CC0 versions from ambientCG or Poly Haven, shrink to 1K, **repack the channels into the `orm.webp`** (a small Python Pillow script, ask ChatGPT: "merge ambient-occlusion, roughness and metalness greyscale images into R, G, B of one PNG, then save as WebP quality 85"), convert the normal map to **OpenGL convention** (Y up) if it is DirectX style.
2. Write `materials.json` with sensible **`metresPerTile`** (brick 2.5, plaster 4, concrete 4, asphalt 6, roof 3) and a **`tint`** per set.
3. **Seamlessness check:** tile each albedo 3 x 3 in an image viewer; no obvious repeating blobs. If it repeats badly, ask ChatGPT for a Pillow script that cross-fades the edges, or choose another set.
4. **`LICENCES.md`** with every source link and licence.

## TIER 2: Water art (about 1.5 hours)
All **tileable, 1024 x 1024, WebP** (or PNG if you need alpha).
1. `water_normal_a.webp` and `water_normal_b.webp`: two **different-scale** ripple normal maps (a larger flowing one and a fine choppy one), so Friend B can layer and scroll them. (Make them in Blender with a Musgrave/noise texture baked to a normal map, or take from Poly Haven; ChatGPT can write a numpy script that sums several octaves of noise and computes a normal map from the height.)
2. `foam.webp`: a **soft foam / bubbles** greyscale texture (white foam on black), tileable. `foam_streaks.webp`: **stretched** foam streaks for fast flow.
3. `flow_noise.webp`: a **tileable perlin/worley noise** (greyscale) used to break repetition.
4. **Caustics:** 32 frames `caustics_00.webp` ... `caustics_31.webp`, **256 x 256 each**, seamless loop (Blender: a plane with a caustic shader / or ask ChatGPT for a Python script that makes animated Voronoi "caustic" patterns that loop). Greyscale, bright network lines on black.
5. **Debris models (water surface props)**, `.glb`, each under 150 KB: `plank.glb`, `branch_small.glb`, `plastic_bottle.glb`, `crate.glb`, `barrel.glb`, `leaves_cluster.glb` (flat leaf cards), `foam_patch.glb` (a flat quad with alpha, for foam rafts), `tyre.glb`.

## TIER 3: Sky and light art (about 1 hour)
1. **HDRIs** (Poly Haven, CC0, download the **1K .hdr**): an **overcast** sky (`overcast_1k.hdr`), a **dark storm** sky (`storm_1k.hdr`), a **dusk** sky with an orange horizon (`dusk_1k.hdr`), and a **night** city-glow sky (`night_1k.hdr`). Keep each under 1.5 MB. (If a 1K file is too big, use a 512 pixel-wide version.)
2. `cloud_layer_a.webp`, `cloud_layer_b.webp`: tileable **cloud alpha layers** (soft, 1024 x 512) for a parallax cloud dome.
3. `lightning_bolt.png` (256 x 1024, branching, transparent), plus 3 variants.
4. `rain_streak.png` (64 x 256, soft, transparent) and `rain_splash_sheet.webp` (8 frames of a splash ring, 1024 x 128).
5. `lens_dirt.webp` (a subtle droplet/dirt mask for the screen), `vignette.webp` (not required).

## TIER 4: Much better buildings (about 3 hours)
The current models are simple and **have no UV maps and no real detail**. Redo and add buildings with **UV maps, real depth and clutter.** The renderer will apply your PBR materials by `materials.json`, so **model with material slots named by purpose** (`wall_main`, `wall_trim`, `window_glass`, `window_frame`, `roof`, `balcony_rail`, `door`, `shutter`, `metal`, `ac_unit`) rather than flat colours.
**Build these (each with proper UVs, window reveals/inset 15-25 cm, sills, ledges, drainpipes, and 3 to 6 detail props):**
1. `house_b2.glb`, `house_c2.glb` (rebuilds of our two houses with detail), `apartment_5_v2.glb` (balconies with railings, AC units on the façade, cables, shutters on the ground floor), `shop_row_v2.glb` (roll-down shutters, awnings with real fabric folds, blank signage boards, a drainpipe), `school_v2.glb`, `hospital_v2.glb`.
2. New: `rowhouse_a.glb`, `rowhouse_b.glb` (narrow 3-storey terraced houses, bay windows, steps, railings, chimneys), `brownstone.glb` (Hoboken style stoop and cornice), `chawl_row.glb`, `bungalow.glb`, `tower_20.glb`, `warehouse.glb`, `mall.glb`, `petrol_station.glb`, `bus_shelter.glb`, `footbridge.glb`.
3. **Rooftop clutter models** to scatter on flat roofs: `roof_ac_unit.glb`, `roof_vent.glb`, `roof_antenna.glb`, `roof_water_tank.glb`, `roof_stairhead.glb` (stair access box), `solar_panel_row.glb`.
4. **Façade detail kit** (small reusable pieces): `window_frame_a.glb`, `window_frame_b.glb`, `balcony_a.glb`, `balcony_b.glb`, `shopfront_a.glb`, `door_a.glb`, `cornice_a.glb`, `drainpipe_3m.glb`.
5. **Bake ambient occlusion** into **UV2** for each building in Blender (Bake > Ambient Occlusion, 512 x 512 per building, save as `<name>_ao.webp`), so the corners are already dark.
6. **Interior rooms for night windows** (Friend B uses them for interior mapping): 6 images `interiors/room_warm_a.webp`, `room_warm_b.webp`, `room_tv_blue.webp`, `room_dark.webp`, `room_curtain_yellow.webp`, `room_kitchen.webp`. Each is a **1024 x 1024 atlas**: the four walls + floor + ceiling of a small room laid out in a 3 x 2 grid (floor and ceiling on one row, back/left/right walls on the other, front open), warm lamp light, a bit of furniture and curtains. Draw them in Blender (a room with a lamp, rendered orthographically per wall or just render 6 views) or generate with an image tool you may legally use.
Check each model in https://gltf-viewer.donmccurdy.com/ (right way up, facing -Z, correct size) before sending.

## TIER 5: Roads, ground and decals (about 1.5 hours)
1. **Decals** (WebP with alpha, 512 x 512): `manhole.webp`, `drain_grate.webp`, `crosswalk_zebra.webp` (4 m wide), `stop_line.webp`, `lane_arrow_straight.webp`, `lane_arrow_left.webp`, `crack_a/b/c.webp`, `oil_stain.webp`, `patch_asphalt.webp`, `puddle_mask.webp` (greyscale noise, tileable), `tyre_track.webp`, `mud_splat_a/b/c.webp`, `leaf_litter.webp`, `waterline_mud.webp` (a horizontal tide-line stain strip, tileable horizontally, 1024 x 128: dark mud band with a ragged top edge).
2. **Façade weathering masks** (greyscale, tileable): `grime_streaks.webp` (vertical rain streaks), `peeling_paint.webp`, `moss_patches.webp`, `damp_rise.webp` (damp creeping up from the base).
3. **Vegetation:** `tree_leaf_cards.webp` (RGBA leaf atlas), plus **three new trees** with **leaf-card canopies** and **bark UVs**: `tree_oak.glb`, `tree_birch.glb`, `tree_banyan.glb`; and `grass_clump.glb`, `weed_crack.glb`.
4. **Vehicle upgrade:** UV the `car.glb` and make `car_wet_mask.webp` (a UV mask that is wetter low on the body) and `car_dirt.webp` (road-dirt gradient from the wheel arches).

## TIER 6: Path-traced hero images with Blender Cycles (about 2 hours)
This is the **true ray tracing**, offline. We will add an **"Export 3D town"** button to the results screen (I am adding it, it saves a `.glb` of the whole flooded town: terrain, roads, buildings, props, the flood surface at the moment the run ended). You import that `.glb` into Blender and render it with **Cycles**.
1. Get the export from the game (the button will be on the results screen in the next source zip; until then use the town's own `.json` data with the ChatGPT script described below).
2. In Blender: set **Render Engine = Cycles**, **GPU** if you have one, **1920 x 1080 (and one 3840 x 2160)**, **256 to 512 samples** with **denoising** on. Add a **Principled** material to the water: **Transmission 1.0, IOR 1.33, Roughness 0.08-0.2, Volume Absorption (muddy brown, density tuned)**, a noise **Bump**. Lights: a **Sky texture (Nishita)** for dusk, or the night HDRI plus **emission on the windows** and street lamps, **volume scatter** fog for the rain mist.
3. **Render 8 stills:** Hoboken at night mid-flood, Hoboken dusk, Ellicott City main street flood by day, Hussain Sagar at dusk, Musi river, Chennai Velachery, Mumbai Mithi, and a **close-up of the car in the water**. Make **one 20-second camera fly-through** (slow dolly down a flooded street, 24 fps, 640 samples, denoised, MP4 under 100 MB).
4. Send the PNGs (under 6 MB each) and the MP4, plus the `.blend` file for each (we may re-render). Put the render settings in `HERO-RENDERS.md`.
**ChatGPT prompt for the Blender setup:** "Write a Blender 4.x Python script that imports a glTF file, sets Cycles to GPU with 384 samples and OpenImageDenoise, creates a physically-based muddy floodwater material (Principled BSDF, transmission 1, IOR 1.33, volume absorption brownish), a Nishita sky for dusk, emission on any material whose name contains 'window', a volume-scatter fog, a camera at a given position looking at a given target, and renders to PNG."

## TIER 7: Make the pitch visuals from the best images (45 minutes)
Use the hero renders and the engine screenshots Friend B sends to rebuild **3 slides** (cover, "how real is it", "the flood") and the Devpost banner. Show **before vs after** side by side: this is the proof the game got much more realistic.

---

## Rules
- **CC0 or original only**, everything credited.
- Sizes and names exactly as in the contract. If a name is a problem, ask first, because Friend B's code loads by name.
- Every model checked in the glTF viewer; every texture tile-tested.
- **Send in batches in the order above** (Tier 1 + 2 first because Friend B needs them to test; then 3, 4, 5, 6, 7). Each zip has the same folder layout as the game plus `LICENCES.md` and a short `README.md` of what is inside and anything that is not finished.
