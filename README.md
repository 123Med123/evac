# Evac

**Your real neighbourhood. A real flood. Minutes to get out.**

Evac builds the streets you actually live on in 3D from OpenStreetMap and floods them using real terrain elevation. You pack a go-bag against the clock, then drive out while roads go under, picking up a neighbour who has no car. At the end you get a **printable evacuation plan for your real address**: the safest route, an alternate, the nearest dry shelter and a family meeting point.

## Run it

```bash
npm install
npm run dev        # http://localhost:5180
npm test           # flood model, road graph, routing, fairness calibration, driving
npm run build      # static site in dist/
```

**Controls:**
- `↑`/`W` go, `↓`/`S` brake or reverse
- Hold `←`/`→` to choose the turn at the next junction
- `Space` turns around
- `P` toggles the autopilot (hands-free demo)

**Practice valley** is a generated river town that works with no internet. Demo towns appear automatically when `public/demo/index.json` exists.

## How it works

`address → OpenStreetMap streets, buildings and water + terrain tiles → road graph → priority-flood model → fairness calibration → 3D drive → plan`

- **Flood model** (`src/world/flood.ts`): a priority flood computes, for every terrain cell, the water height at which the river first reaches it. Low streets fill first. A low street behind a ridge stays dry until the ridge is topped, and then floods suddenly. That's what makes real flash floods deadly.
- **When each road closes** (`src/world/build.ts`): a road is impassable once water on it is deeper than 30 cm (about one foot). That's roughly the depth at which moving water can carry away most cars, per the National Weather Service.
- **Fairness on any map** (`src/world/setup.ts`):
  - It picks the most severe flood, up to an 8 m rise, that still gives at least 45 seconds to get out.
  - The neighbour is always someone you can rescue if you leave promptly.
  - Packing too long means you start cut off, never already drowned.
- **Time-aware routing** (`src/world/route.ts`): an earliest-arrival Dijkstra that only uses a road if you finish driving it before it floods. It powers the safest route, the alternate and the autopilot.
- **3D** (`src/render/scene.ts`): plain three.js. All buildings are one merged mesh, roads are one mesh, and flood water is a single shader mesh driven by the arrival levels. There's no post-processing, so it runs on integrated laptop GPUs.

## Team split

| Part | Owner | Contract |
|---|---|---|
| World, flood, routing, driving, 3D, integration | Core | `src/contracts.ts` |
| Go-bag screen, printable plan page | Friend A (`handoff/FRIEND-A-screens.md`) | `BagItem`, `PlanData` |
| Geocoding, OSM and terrain pipeline, demo towns, pitch facts | Friend B (`handoff/FRIEND-B-data.md`) | `Bundle` |

The files in `src/screens/` and `src/game/bagItems.ts` are working stand-ins until Friend A's versions arrive. Live address search plugs in at `src/app/search.ts`.

## Credits

Map data © OpenStreetMap contributors (ODbL). Elevation: Mapzen Terrain Tiles via AWS Open Data. Go-bag essentials follow Ready.gov.
