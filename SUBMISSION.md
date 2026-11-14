# Evac: submission notes (Game Development)

**One line:** a flood evacuation game set in *your* real neighbourhood that ends by handing you a real, printable evacuation plan.

## Problem
Most households have never written or practised an evacuation plan. Flooding is the disaster where that gap kills: many flood deaths happen in vehicles driven into water people misjudged. Generic drills don't stick, because they aren't your streets. (Exact figures with sources: see `PITCH-FACTS.md` from Friend B. Verify every number before it goes on a slide.)

## What it does
1. **Type your address.** Evac builds your actual streets, buildings and terrain in 3D from OpenStreetMap.
2. **Pack a go-bag in 45 seconds.** Every item costs time while the water rises. Some items are traps.
3. **Drive out.** Real roads close as the flood follows real terrain. "Water ahead" warnings teach *turn around, don't drown*, and your neighbour has no car.
4. **Get your plan.** You see your route next to the safest route, plus the nearest dry shelter, an alternate, a family meeting point and the go-bag essentials you missed. It's printable.

## Why it's technically interesting
- **Priority-flood hydrology on real elevation data.** Water spills over ridges correctly, so low streets behind high ground flood late but suddenly.
- **Time-dependent routing.** It works out the latest safe departure and the safest route given when roads go under.
- **A calibration pass that makes any real address fair.** There's a guaranteed escape window, a reachable neighbour, and a believable flood height.
- **Runs on a laptop.** One merged mesh each for buildings and roads, plus a single shader for the water, with no post-processing.
- 15 unit tests cover the flood model, routing, calibration and driving, including a bot that drives the safest route to safety.

## Demo script (2 minutes)
1. (15 s) "Who here has an evacuation plan?" Open Evac on a demo town with real flood history (Ellicott City).
2. (25 s) Go-bag: grab the photo albums. The delay counter jumps and the water gauge rises.
3. (50 s) Drive. Point out the road going under on the minimap, take a detour, pick up the neighbour, reach the green beacon. Press **P** to use the autopilot if hands are full.
4. (30 s) The plan: your route against the safest route, the shelter, the meeting point, missed essentials. "Print it and put it on your fridge."

## Honest limits
- The flood is a simplified hydrological model, not an engineering forecast.
- Shelters are public buildings on dry ground, not official designated shelters. Always follow local officials.
- Map detail varies by area. Demo towns are pre-baked so the demo works offline.
