# Evac · Judge-ready playtest

Run the checks in Chrome on the demo laptop, using the same build you will present. Record the build version and mark each row Pass or Fail. Keep a screenshot or short repro for any failure.

| # | What to do | What should happen |
|---:|---|---|
| 1 | Open the start screen in a fresh tab. | The title, demo choices, and start action are visible. You can start without an address. |
| 2 | Select Ellicott City. | Its streets, buildings and terrain load. The town label and go-bag phase appear. |
| 3 | Select Hoboken. | Washington Street and waterfront terrain load. The town label and go-bag phase appear. |
| 4 | Select Johnstown. | The downtown valley and river confluence area load. Select all three towns again with internet access disconnected and the local server still running. All three remain playable. |
| 5 | Start packing. Pick an item and then let the timer reach zero. | The round starts at 45 seconds. Items consume time, the countdown continues, and expiration moves you into driving. |
| 6 | Drive with the arrows. Press Space, R and P separately when each is available. | Steering and throttle match the key hints. Space turns the car around. R repairs when eligible. P toggles autopilot and the UI shows its state. |
| 7 | Drive from a dry street into simulated floodwater, then leave it before zero health. | The health bar drains in water. After leaving it, the car remains controllable and the water damage stops. |
| 8 | Stay in water until the health bar reaches zero. Separately test timer expiry and arrival at a shelter with positive health. | Only zero health triggers game over. Timers and shelter arrival advance or resolve their own phases. |
| 9 | Reach the in-game shelter, complete a rescue before its deadline, then miss a different rescue deadline. | A timely rescue increases score and earns the intended coins. A missed rescue gives no completion reward. |
| 10 | Earn coins. Buy an upgrade, equip a car skin, then sell an eligible item. Try another purchase with insufficient coins. | Buying deducts the displayed price. The equipped item is visible. Selling credits the displayed amount. The unaffordable purchase is rejected. |
| 11 | Record the coin balance, purchased items and equipped item. Refresh. | The coin balance persists and the shop reflects the saved inventory and equipped item. |
| 12 | Keep a run active for at least 60 seconds and time the first two theme changes. | The scene automatically changes from light to dark at about 30 seconds and back at about 60. Controls, status and visibility remain usable. |
| 13 | Open the plan page after a run and compare it with that town and the items collected. | It shows the correct location, simulated primary and alternate routes when available, an in-game destination, a meeting point and missing go-bag items. Unavailable choices are labelled. |
| 14 | Open Print Preview from the plan page. | Key details and map legends stay visible. Text, route lines and page edges are legible. The printout identifies the routes as simulated. |
| 15 | Connect the laptop to a projector at 1280×720 and run the judge route from the back of the room. | Prompts, controls, health and score are readable. The entire playable view fits and inputs still work. |
