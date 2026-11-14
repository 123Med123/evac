# Evac

## Inspiration

A route you use every day can become impassable during a flood. In Ellicott City, Maryland, the National Weather Service recorded a five-foot rise on Hudson Branch in 24 minutes during the 2018 flash flood. FEMA’s 2023 National Household Survey found that 31% of respondents reported learning their evacuation routes in the previous year. We wanted to turn the question “Where would I go?” into something players could rehearse on familiar streets. [National Weather Service](https://www.weather.gov/lwx/EllicottCityFlood2018) · [FEMA survey](https://fema-community-files.s3.amazonaws.com/2023-National-Household-Survey.pdf#page=21)

## What it does

Evac is a flood evacuation game built around real neighbourhoods. Search for a location or choose a bundled demo town. Before you drive, you have 45 seconds to pack a go-bag. Every item takes time while the simulated water rises. On the road, you watch for closures and choose when to turn back or take a detour. Driving through simulated water damages the car, and the run ends at zero health. Reaching an in-game shelter opens timed rescue missions. Points earn coins for upgrades and car skins, and the scene switches between day and night every 30 seconds.

At the end, a printable plan gathers the primary and alternate practice routes, an in-game destination, a family meeting point and supplies you missed. The flood is a simplified simulation. The in-game shelters are mapped public buildings on ground the model marks dry. Official alerts and local designations govern real evacuation decisions.

## How we built it

We use React, TypeScript and three.js. The data pipeline combines OpenStreetMap streets and buildings with Mapzen Terrain Tiles, then packages them into a common format for the 3D game. Elevation and terrain connectivity determine when an area fills in the simulation. A ridge can keep an area dry until the simulated water reaches its crest. The routing logic compares when a car can clear a road with when that road closes. [OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright) · [Mapzen Terrain Tiles via AWS Open Data](https://registry.opendata.aws/terrain-tiles/)

## Challenges we ran into

The map services were unreliable during testing, so we prepared offline neighbourhoods for Ellicott City, Hoboken and Johnstown. A second check showed that two bounded map exports included incomplete river outlines. We retrieved the missing geometry and checked that the outlines closed. The maps and elevation can now load locally even when the live map services are unavailable.

## Accomplishments we're proud of

We got real Ellicott City streets into the game and built a reusable pipeline for two more towns. The same game can now explore a steep river valley and a low waterfront. The road network gives us a way to show how the best playable route can change while a player is driving.

## What we learned

A map can look complete even when it is missing pieces that matter to gameplay. We learned to check road connections and water outlines separately, and to treat the printable plan as a prompt for a family conversation.

## What's next

We want to test whether players can explain why a route closed and choose an alternative in a fresh scenario. We also want to improve live map reliability and explore how to incorporate official shelter and evacuation information where it is available.
