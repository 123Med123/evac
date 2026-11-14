# Evac judge requirements

Use the release build identifier and the date when collecting live evidence. Images in this folder show the Easy mode design prototype.

| Requirement | Where / current evidence | Judge check under one minute | Screenshot |
|---|---|---|---|
| Score | The Standard game showed results in the prior Chrome play-test. Easy mode has a breakdown design. | Finish a quick test run. Add the displayed rewards and penalties and compare the total. | [Prototype score screen](evidence/scores.png) |
| Health bar and end at zero | Prior Standard runs reached a wreck screen and debrief. The Easy mode HUD has a numeric design. | Watch health fall on a scripted test run. Confirm play continues above zero and the run ends at zero. | [Prototype HUD](evidence/drive.png) |
| Light/dark every 30 seconds | The prior source used a 30-second change. The new release needs verification, including its Easy mode preference. | In Standard mode, wait through the next scheduled change. In Easy mode, try keeping the selected theme. | Release evidence pending |
| Buy and sell goods and skins | Prior Standard Chrome session bought and sold a repair kit and bought and equipped Rescue Orange. The final merged build needs verification. | With a funded test wallet, buy and sell a repair kit. Equip a purchased skin, then sell it and check the displayed balance and equipped skin. | Release evidence pending |
| Accessible to an older first-time player | Design prototype and test plan are ready. Release and volunteer evidence are pending. | Open Easy mode with the keyboard. Try the untimed bag, hold Go, pause, then resume. | [Mode picker](evidence/mode.png) · [Bag](evidence/bag.png) |
| Offline launch | The prototype opened offline. The owner's launcher release needs a clean-machine test. | Disconnect the internet. Launch from the extracted folder and start a saved town. Save a test score. | [Prototype offline screen](evidence/offline.png) |
| High score calculation | Easy mode score layout exists. The calculation needs a known-score fixture and the release UI. | Save two test runs with different totals. Confirm the higher eligible total is displayed or sorted first. | [Prototype scores](evidence/scores.png) |
| Supabase add, modify, delete | Owner-owned feature. Remote persistence needs release evidence. | With a test profile online, add a score, change its name, reload, then delete it and reload again. | [Prototype score controls](evidence/scores.png) |

For offline queue verification, save with connectivity off and confirm the score is available locally. Reconnect and check that the remote entry appears once.
