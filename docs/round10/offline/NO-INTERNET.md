# Offline play evidence

This is a browser emulation using the exact attached `evac-offline.zip` app and a local Node launcher on Linux. It is separate from a physical Wi-Fi and Ethernet test. The lab prevented external HTTP requests and explicitly reported browser offline state. The service worker was blocked during the cold-load check so the local server had to supply the assets.

- The Home screen and Easy-mode bags for Ellicott City and Hussain Sagar loaded. Both drive introductions appeared. Holding Go moved the in-game distance from 530 to 450 metres in Ellicott and 190 to 160 metres in Hussain Sagar, with score increases in both. See the Chromium screenshots and progress text in evidence.
- The initial cold localhost run logged 141 loopback requests and zero external requests or failed requests. It did not reach results in either town.
- While the browser reported itself online on a different run, the local application attempted Open-Meteo weather. Localhost by itself does not force offline behavior.
- Home still shows the Sign in button, account promotion and “Any address or coordinates on Earth, when you are online.” The offline route does not require account setup to play a baked town. Verify sign-in and remote-score wording on the team's venue build.

Full Easy end-to-end runs after a physical network disconnect **NOT TESTED**. 

A follow-up lab capture opened the offline account dialog. Its banner says “You are offline. Signing in needs the internet; the game itself still works.” The local High scores panel opened on an empty board and showed “No scores yet. Finish a drive and save yours.” The account and score screens are captured under devpost. The empty board does not establish sync behavior.
