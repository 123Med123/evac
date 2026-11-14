# Evac · Two-minute judge pitch

Use a 16:9 canvas. Give each slide one large title, one clear visual and a short source footer where needed. Use a screenshot from the current build or label an illustration as a mock-up. Add team names to slide 6 before presenting.

## 1 · Hook and title · 0:00–0:14

**Slide text**

> EVAC  
> Your usual road is underwater. Where do you go?

**Layout** — Full-screen split between the same street before and during the simulated flood. Set the title in the clear half and highlight the road that closes.

**Say** — You know the quickest way out of your neighbourhood. Now imagine that road floods while you’re at the wheel. Where would you turn? Evac lets you practise that decision on streets you recognise.

## 2 · The problem · 0:14–0:34

**Slide text**

- **5 feet in 24 minutes** · Hudson Branch, Ellicott City, 2018
- **31%** · Respondents who reported learning their evacuation routes in the previous year, FEMA 2023 survey

**Layout** — Two large numbers, each with a one-line label. Put sources in a readable footer. [NWS Ellicott City flood review](https://www.weather.gov/lwx/EllicottCityFlood2018) · [FEMA survey](https://fema-community-files.s3.amazonaws.com/2023-National-Household-Survey.pdf#page=21)

**Say** — In the 2018 Ellicott City flood, Hudson Branch rose five feet in 24 minutes. In FEMA’s 2023 survey, 31 percent of respondents reported learning their evacuation routes in the previous year. We wanted to help players rehearse what they would do when a familiar route suddenly closes.

## 3 · Live demo · 0:34–1:01

**Slide text**

> Pack. Drive. Reroute.

**Layout** — Switch to an Ellicott City run already at a junction. Ask a judge which road to take. Show the low road fill and take the dry detour. Keep a screenshot of that junction ready. Use only controls and screens confirmed in the current build.

**Say** — We’re on Main Street in Ellicott City. Before driving, you have 45 seconds to pack, and every item takes time. We’ve queued the run at a junction. Which road would you take? Watch the low road fill. The detour is longer, but we can get through while it’s still dry.

## 4 · How it works · 1:01–1:20

**Slide text**

> OpenStreetMap + terrain → 3D neighbourhood → roads close as water rises

**Layout** — Show a street map, a cross-section with a ridge, and the route changing. Put React, TypeScript and three.js in a small footer.

**Say** — OpenStreetMap supplies the streets and buildings. Mapzen supplies the elevation. Our simplified flood model fills low, connected ground first. A ridge can delay flooding until the water overtops it. The route finder checks whether the car can clear each road before it closes.

## 5 · Four required features · 1:20–1:42

**Slide text**

- **Score** · Complete timed rescues
- **Health** · Simulated water damages the car. Game over at zero.
- **Day and night** · Visibility changes every 30 seconds
- **Shop** · Trade coins for upgrades and skins

**Layout** — Four tiles using game UI crops. Show score and the health bar above the shop and day/night pair.

**Say** — Rescue missions earn points and coins. The car loses health in water, and the run ends at zero. Day and night switch every 30 seconds, so visibility changes on the same roads. The shop lets players buy and sell upgrades and skins using coins earned in the game.

## 6 · What players take home · 1:42–2:00

**Slide text**

> Rehearse a decision. Take home a plan.

- Primary and alternate practice routes, an in-game destination, a meeting point and missing supplies
- Next · Test whether players can explain a safe reroute in a fresh scenario
- Team · [Names and roles]

**Layout** — Show a cropped print preview beside the next playtest question. Put team names below it.

**Say** — After the run, a printable plan gives families something to talk through: a backup route, a meeting point and supplies to pack. The game uses simulated routes and destinations. Next, we’ll test whether players can explain a safe reroute in a fresh scenario without hints.

## 30-second fallback

> Our demo is paused at an Ellicott City junction. Here’s the screenshot we prepared. The low road closes as floodwater rises in the simulation. The longer road stays open long enough to get through. Evac builds scenes like this from real streets and elevation, then lets players pack, drive and practise rerouting. The printable plan gives the family a starting point to discuss routes, a meeting place and missing supplies. In a real emergency, follow official alerts and instructions.

**Rehearsal** — Time the talk with the slide changes. Pause for the judge’s answer on slide 3. The source of the two pitch statistics is in the slide 2 footer. Check every game feature against the build you plan to present.
