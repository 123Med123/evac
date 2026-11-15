# Launcher misuse tests

| Scenario | Observed result | Clear for a first-time player? |
| --- | --- | --- |
| Start without Node | Linux exited 1: “Node.js is needed to run Evac offline. Install it from https://nodejs.org (one time, then no internet is needed).” Windows batch has an equivalent early exit. | Clear instruction, but blocks a no-install demo. |
| Spaces and apostrophe in path | Linux sh start.command served Home from a temporary folder with both. | Yes |
| Default-equivalent port occupied | Occupied 5520, found 5521. It printed and attempted to open both URLs, falsely announcing the occupied port as Evac. | No |
| Close launcher, reload tab | Loopback connection refused. | Add “Keep this window open while you play.” |
| Missing locale | HTTP 200 with Home HTML instead of a JSON 404. | No |
| Extract All, launch inside ZIP, Desktop, OneDrive, USB, two native windows | NOT TESTED on Windows. A loopback guard reproduced the busy-port failure. | Record during venue test. |
| Physical unplug, sleep/wake, rename live folder | NOT TESTED on venue hardware. | Confirm there. |

[Terminal results](evidence/launcher-results.json).
