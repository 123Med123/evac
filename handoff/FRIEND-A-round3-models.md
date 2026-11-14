# Friend A, round 3: realistic 3D models (Spline → GLB)

Evac's 3D world currently uses simple boxes for the car, people and props. Your job: **make realistic 3D models in Spline** (spline.design) and export them as **.glb** files. The game loads them with three.js and swaps them in. The judges asked for realism, and these models are the biggest visual upgrade we can make.

**Time:** about 3–4 hours. **Send models one at a time as they're done**, starting with the car.

---

## The rules every model must follow (or it won't line up in the game)
| Rule | Value |
|---|---|
| Format | `.glb` (Spline: Export → 3D Formats → GLTF Binary / GLB) |
| Scale | **1 unit = 1 metre**. A car is about 4.4 m long, 1.8 m wide and 1.5 m tall. A person is about 1.75 m tall. |
| Up axis | **Y up** |
| Facing | Vehicles face **−Z** (the front of the car points to −Z) |
| Origin / pivot | **Ground centre**: the model sits on y = 0 and is centred on x/z |
| Size | Each file **under 2 MB**. Triangles: car ≤ 20k, person ≤ 8k, props ≤ 3k each |
| Materials | Simple PBR colours (base colour, roughness, metalness). If you use textures, keep them ≤ 1024×1024. No video or HTML layers. |
| Names | Name the car's paint mesh exactly **`paint`** (the shop recolours it for skins). Name the headlight meshes **`headlight_L`** and **`headlight_R`**, and the tail lights **`taillight_L`** and **`taillight_R`**. |
| Lights / cameras | **Delete them** before export. The game has its own. |

**If Spline won't let you export GLB on the free plan:** check Export → GLTF first. If it's really locked, use **Blender** (free) for the same models, or download **CC0** models from **Poly Pizza** (poly.pizza) or **Kenney** (kenney.nl/assets). CC0 only, and write down where each one came from.

## The models (filenames must match exactly)
1. **`car.glb`**: a realistic family hatchback or sedan. Wheels separate (named `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR`) so we can spin them. Glass slightly transparent and dark. Paint mesh named `paint`, default red.
2. **`person.glb`**: a standing adult in a rain jacket, waving one arm. If Spline lets you add a simple looping wave animation, include it and name it `wave`; if not, a static waving pose is fine.
3. **`shelter.glb`**: an emergency shelter marker: a sturdy sign post with a green "SHELTER" panel and a small medical tent. Don't copy the Red Cross trademark; use a plain green cross or a house-with-arrow icon. About 6 m wide.
4. **`barricade.glb`**: an orange-and-white striped road barricade with a "ROAD CLOSED" sign. About 2.5 m wide.
5. **`debris_bin.glb`**: a wheelie bin (it will float in floodwater).
6. **`debris_branch.glb`**: a broken tree branch with a few leaves.
7. **`tree_a.glb`** and **`tree_b.glb`**: two different street trees (deciduous), about 8–10 m tall, low-poly but realistic shapes.
8. **`streetlight.glb`**: a modern street light pole, about 8 m tall. Name the lamp head mesh `lamp` (we make it glow at night).

**Stretch goals (only if everything above is done):** `sandbags.glb` (a short wall of sandbags), `cone.glb` (a traffic cone), `house_a.glb` (a small 2-storey house, about 8×10 m footprint).

## How to check a model before sending
1. Open **gltf-viewer.donmccurdy.com** and drag the .glb in. Check it's the right way up, facing −Z (the car front points away from you in the default view), and sitting on the grid.
2. Check the file size is under 2 MB.
3. In the viewer's scene tree, check the mesh names (`paint`, `wheel_FL`…).

## Prompts to paste into ChatGPT (to help you learn Spline fast)
**Prompt 1: Spline crash course**
> I'm making game-ready 3D models in Spline (spline.design) for a three.js web game. Teach me the fastest workflow to model a realistic low-poly car (about 20k triangles max): blocking out the body with primitives, boolean cuts for wheel arches and windows, bevels, materials (PBR colour, roughness, metalness, glass), naming objects, setting the pivot at ground centre, making 1 unit = 1 metre, and exporting a .glb. Give me step-by-step instructions with the exact menu names in Spline.

**Prompt 2: Spline AI generation (if available on your account)**
> Write me 8 short, precise prompts for Spline's AI 3D generator to create these game props in a realistic style: a family hatchback car, an adult in a rain jacket waving, an emergency shelter sign with a tent, an orange-and-white "ROAD CLOSED" barricade, a wheelie bin, a broken tree branch, a deciduous street tree, and a modern street light. Each prompt should specify a realistic style, a plain background, no text logos, and a clean low-poly topology suitable for real-time games.

**Prompt 3: fix problems**
> My Spline model exports as .glb but [describe the problem: wrong size / lying on its side / facing the wrong way / too big a file / names lost]. How do I fix it in Spline (or in Blender if Spline can't)? Give exact steps.

## Send back
- The `.glb` files with the exact names above.
- A `MODELS.md` with one line per model: the filename, triangle count, file size, and whether you made it or where it came from, with its licence.
- A screenshot of each model in the gltf viewer.
