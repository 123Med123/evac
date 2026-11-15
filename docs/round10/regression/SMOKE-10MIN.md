# 10-minute release smoke test

Record build ID, date, browser and OS. Mark failures with bug IDs. Prepare one disposable account, a matching saved drive fixture on an authorized test deployment and a clean test computer. Use the full checklist for a fresh five-minute drive, account registration and second-owner tests.

| Time | Area | Checks and expected results |
| --- | --- | --- |
| 0:00–2:00 | Offline launcher | ☐ Confirm Node is absent on the clean PC. ☐ Disconnect Wi‑Fi and Ethernet. ☐ Extract the ZIP. ☐ Double-click start.bat. ☐ Exactly one browser opens on loopback. ☐ Home lists the saved towns. |
| 2:00–4:00 | Easy mode | ☐ Enter Ellicott City in Easy mode. ☐ Select an item and continue. ☐ Verify the Go and Stop names and keys. ☐ Go moves the car. ☐ Stop halts it. ☐ Verify that the HUD advances and a prompt is legible with sound off. |
| 4:00–5:30 | Real place and plan | ☐ Reconnect. ☐ Open a second saved location and check its name and visible map credit. ☐ Build from 17.4239, 78.4738. ☐ Inspect the route and shelter if the generation finishes. |
| 5:30–6:30 | Standard and scoring | ☐ Open Standard mode and check steering and score/health HUD. ☐ Open the shop and verify a purchase cannot lower coins below zero. |
| 6:30–10:00 | Database and settings | ☐ On the authorized test deployment save a fixture result as QA-test. ☐ Reopen the board and check the row. ☐ Rename the same row and verify it after refresh. ☐ Delete it and confirm after refresh. ☐ Toggle one theme and larger text, refresh, and check both persist. |

A missing fixture or an unfinished build is **NOT TESTED**. Never use a stranger’s score for the database steps.
