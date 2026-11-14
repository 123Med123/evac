# Friend A, round 4: the art pass (about 6-8 hours of work, in priority order)

Your car, person, shelter and trees are in the game and they look great. Now we want the **whole town** to look like a real place, plus the art for the pitch. Do the jobs **in this order**: if you run out of time, the top ones matter most. Send each batch as soon as it is done (don't wait to finish everything).

**Rules for every 3D model** (same as before): glTF Binary `.glb`, **Y up, 1 unit = 1 metre, the front faces -Z, the pivot at the middle of the base on the ground**, no textures needed (plain coloured materials are fine), **under 400 KB each**, low-poly (under 3,000 triangles). Name parts clearly (e.g. `wheel_FL`, `lamp`). Put a one-line note in `MODELS.md` for each: what it is, the triangle count, the licence (CC0 or "original").

**Tools:** Spline (export glTF/GLB), or Blender (free; ask ChatGPT for a Python script that builds the model, then run it in Blender's Scripting tab and export), or CC0 libraries (Kenney.nl, Quaternius, poly.pizza with the CC0 filter) as a base to edit. Credit anything you didn't make from scratch.

---

## Job 1: Buildings (the biggest visual win), about 2 h
The game currently draws buildings as plain extruded boxes with pitched or flat roofs. We want **real building models** the game can swap in for the most common types. All sit with the ground floor at y = 0, **footprint centred**.

| File | What | Size (m) |
|---|---|---|
| `house_b.glb` | 2-storey house with a pitched tile roof, a porch, a chimney | about 9 x 11 x 8 tall |
| `house_c.glb` | **Indian-style** flat-roof house: concrete, a parapet, a rooftop water tank, a small balcony, a gate | about 9 x 10 x 7 |
| `apartment_5.glb` | 5-storey apartment block: balconies, an AC unit on each balcony, a rooftop tank, a ground-floor shop shutter | about 14 x 20 x 16 |
| `shop_row.glb` | A low row of 4 shops with awnings and signs (blank signs, no real brands) | about 16 x 8 x 6 |
| `school.glb` | A school building, a flagpole and a playground wall | about 25 x 12 x 9 |
| `hospital.glb` | A hospital with a plain red plus sign (not a trademark) | about 30 x 16 x 14 |
| `place_of_worship.glb` | A small neutral community building with a dome | about 12 x 12 x 10 |
| `fire_station.glb` | A fire station with two big bay doors | about 14 x 12 x 8 |

**ChatGPT prompt (one per model, paste the Blender route):**
> I'm making a low-poly 3D model for a web game, in Blender 4.x with Python. Write one complete Python script that builds [MODEL NAME: description, size in metres above] from simple meshes (cubes, cylinders, planes), with clean named parts, flat colours made with separate materials (no image textures), a ground-centred origin (lowest point at y=0 after export), and front facing -Z. The script must then export a .glb with Y-up. Keep it under 3,000 triangles. Explain how to run it.

## Job 2: Vehicles and street furniture, about 1.5 h
`bus.glb` (city bus, about 11 m long), `auto_rickshaw.glb` (3-wheeler, about 2.7 m), `truck.glb`, `motorbike.glb`, `bicycle.glb`, `ambulance.glb`, `taxi.glb`, `police_car.glb`, `rescue_boat.glb` (an inflatable, 4 m), `traffic_light.glb` (with the `light_red/yellow/green` parts named), `power_pole.glb` (with wires as a thin box), `bus_stop.glb`, `hydrant.glb`, `bench.glb`, `bin.glb`, `fence_10m.glb` (a 10 m fence panel, so it can be tiled), `flood_gauge.glb` (a tall pole marked in metres, so players can read the depth), `sandbag_wall.glb`, `road_sign_flood.glb` (a "flood ahead" triangle).
Vehicles face -Z; **wheels must be separate parts named `wheel_FL` etc.** so the game can spin them.

## Job 3: Nature and animals, about 1 h
`tree_palm.glb`, `tree_neem.glb` (a wide round tree), `tree_dead.glb` (a bare tree for flood debris), `bush.glb`, `grass_tuft.glb` (a few crossed quads), `reeds.glb` (for the river edge), `rock.glb`, `log.glb` (floating debris), `dog.glb` (a simple dog with a `wag` animation and a `sit` pose), `cow.glb` (yes, on Indian roads), `chicken.glb`.

## Job 4: People and animation, about 1 h
Using your `person.glb` as the base, export these as **separate GLBs** (same rig and size) so the game can pick them: `person_child.glb` (smaller, 1.1 m), `person_elder.glb` (with a walking stick), `person_blue.glb`, `person_green.glb`, `person_red.glb` (different jacket colours so every neighbour looks different). Add animations: `wave` (you have it), `idle`, `walk`, `run`, `carry_bag`, `climb_in` (getting into the car), `panic` (arms up).

## Job 5: Textures, about 45 min
Seamless, **512 x 512, JPG, under 150 KB each**: `asphalt_wet.jpg`, `asphalt_dry.jpg`, `grass.jpg`, `mud.jpg`, `brick.jpg`, `plaster.jpg`, `concrete.jpg`, `roof_tile.jpg`, `sand.jpg`, plus `water_normal.png` (a tileable water ripple normal map, 512 x 512).
**Use CC0 sources only:** ambientCG.com (the CC0 filter; download the 1K colour, shrink it to 512), Poly Haven. Put the credit for each in `TEXTURES.md`.

## Job 6: UI art (SVG), about 1.5 h
1. **Go-bag icons**: 24 flat icons in **one consistent style** (same stroke width, same corner radius, 64 x 64 viewBox, `currentColor`): water, food, flashlight, first aid, medicine, power bank, documents, cash, whistle, clothes, pet, console, photos, laptop, plug, radio, blanket, phone cable, map, lighter, ID card, glasses, baby supplies, mask. Files `public/icons/<name>.svg`.
2. **Logo + favicon**: `logo.svg` (a car on a rising wave inside a drop shape; the name "Evac"), `favicon.svg`, `og-image.png` (1200 x 630, a banner for sharing).
3. **Skin previews**: 6 PNG renders (512 x 512, transparent) of the car in each skin colour: Classic red `#d63c3c`, Rescue orange `#ff7a1a`, Patrol blue `#2f6fff`, Taxi yellow `#ffd23f`, Ambulance white `#f2f4f7`, Gold `#d4a62a`. (Open car.glb in the glTF viewer, change the `paint` colour, screenshot.)
4. **Badge art** for the end screen: `badge_survivor.svg`, `badge_rescuer.svg`, `badge_speedrun.svg`, `badge_perfect_bag.svg`.

**ChatGPT prompt for icons:**
> Design 24 SVG icons for a flood-preparedness game's go-bag screen. Style: flat, rounded, 2px stroke, 64x64 viewBox, single colour via currentColor, friendly. Give me each as a complete standalone <svg> in its own code block, named: [list]. Keep the visual weight identical across all of them.

## Job 7: The pitch visuals, about 1 h
- **Slide deck art** for the 5-minute pitch: 8 slides (Canva or Google Slides), dark navy `#0e1621` with accent orange `#ffb547` and teal `#3ddc97`. Slides: the problem (a real flood fact), the idea, a live demo screenshot, how it works (OpenStreetMap + terrain + real flood gauges), the go-bag tradeoff, the printable plan, who it helps, what's next. Don't invent statistics; use the facts in `PITCH-FACTS.md`.
- **3 clean screenshots** of the game (night, day, mid-flood) at 1920 x 1080 for Devpost.
- **A 20-second screen recording** (a GIF or MP4 under 8 MB) of a drive through rising water.

## Job 8 (stretch): a Spline hero scene
A small interactive Spline scene for the landing page: a little town block with a rising water plane you can scrub. Export the public viewer link, and a still image fallback.

---

## What to send back
One zip: `models/*.glb`, `textures/*`, `icons/*.svg`, `ui/*`, `pitch/*`, plus `MODELS.md`, `TEXTURES.md` (a table of file / source / licence for every file). Send **Job 1 first**, as soon as it's done.

**Before you send:** open each GLB at https://gltf-viewer.donmccurdy.com/ and check it faces the right way, stands on the grid, and isn't giant or tiny.
