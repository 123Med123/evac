# Evac Round 10 QA handoff

**Judging blocker R10-A01.** The supplied offline ZIP requires Node. On Windows the batch file stops when it cannot find Node, confirmed by reading the launcher. The Unix equivalent failed in the lab with Node removed from PATH. Send the team the exact attachment hash and test the separate Windows PowerShell candidate on the actual judging computer.

**Test subject** `evac-offline.zip` SHA-256 `536f022af0dbab3493f8e72a3cb5642662cf92bb34b21854c38eadd4b8143628`, and the public Evac deployment for public UI and locale checks. The candidate is optional and lives in `offline/launcher-candidate/`. No production test rows or accounts were created. The separately supplied Home kit is a design brief and harness. Round 9 carryover remains unverified because its brief and handoff were unavailable.

| Task | Status | Evidence or missing test |
| --- | --- | --- |
| A1 | PARTLY | Windows startup dependency confirmed by script inspection. Physical Windows matrix NOT TESTED. |
| A2 | PARTLY | Linux path, busy port and closed terminal tested. Remaining physical scenarios NOT TESTED. |
| A3 | NOT DONE | Windows warning dialogs NOT TESTED. README review and draft copy included. |
| A4 | PARTLY | Exact Unix launcher tested on Linux. Native Mac NOT TESTED. |
| A5 | PARTLY | ZIP and extraction sizes and one Linux lab timing. Three-PC stopwatch NOT TESTED. |
| A6 | PARTLY | Cold offline-emulated Home, bags and driving starts in two towns. Full runs with physical disconnect NOT TESTED. |
| A7 | PARTLY | A4 and Letter handouts include actual app screenshots. Windows dialog screenshots NOT TESTED. |
| B1 | PARTLY | Two public leaderboard tabs inspected. Guest/signed-in/signed-out CRUD NOT TESTED. |
| B2 | NOT DONE | Live name validation and rendering NOT TESTED. Cases prepared. |
| B3 | NOT DONE | Server-side spoofed number behavior NOT TESTED. Cases prepared. |
| B4 | NOT DONE | Cross-account ownership and guest mutation NOT TESTED. |
| B5 | PARTLY | No private data visible on empty public boards. Signed-in payload NOT TESTED. |
| B6 | NOT DONE | Local storage, reconnection and duplication NOT TESTED end to end. |
| B7 | PARTLY | Gap and five-step proposed support flow documented. Account deletion NOT TESTED. |
| C1 | PARTLY | 10 reviewer sheets prepared and 143 keys each checked. Native reviews pending. |
| C2 | PARTLY | Current JSON preserved and 10 notes files prepared. Native edits pending. |
| C3 | PARTLY | Urdu settings and Easy bag captured. Full drive and results NOT TESTED. |
| C4 | PARTLY | Shipped fonts inventoried. Full glyph and guide coverage NOT TESTED. |
| C5 | PARTLY | 21 draft Hindi/Telugu rows. Full screen inventory and native reviews pending. |
| C6 | NOT DONE | Native Telugu, Tamil, and Bengali recordings and listening pending. |
| D1 | DONE | Production narration with timed shots and source. |
| D2 | DONE | 16 production shots with click paths and privacy notes. |
| D3 | PARTLY | Three preview cuts, SRT, VTT and thumbnail. The preview uses lab screenshots and generated narration. Required live recording NOT TESTED. |
| D4 | PARTLY | Caption line length and reading speed verified. Muted watch-through and independent viewer NOT TESTED. |
| E1 | PARTLY | Chromium mobile emulation evidence in both orientations. Physical tablet NOT TESTED. |
| E2 | PARTLY | 390 px browser captures and DOM measurements. Complete screen coverage pending. |
| E3 | NOT DONE | Real zoom, pull-to-refresh, wake and keyboard overlay NOT TESTED. |
| E4 | NOT DONE | Calls, lock and background/foreground on a phone NOT TESTED. |
| E5 | PARTLY | Emulated main controls. Full physical finger-only run NOT TESTED. |
| F1 | PARTLY | Chromium forced-colors Home and bag. Native Windows themes and later screens NOT TESTED. |
| F2 | PARTLY | Reflow check. Native 300% Magnifier and macOS Zoom NOT TESTED. |
| F3 | PARTLY | Input and target observations. Full one-switch run and physical tremor NOT TESTED. |
| F4 | PARTLY | Control names inspected. Native Voice Access and Voice Control NOT TESTED. |
| F5 | PARTLY | Visible prompt and settings review. Full audio/caption and flashing measurements NOT TESTED. |
| F6 | DONE | Easy HUD and pre-drive decisions counted. |
| F7 | PARTLY | Theme timer and setting inspected. Older players’ reactions NOT TESTED. |
| G1 | DONE | Seven published town claims checked against official sources. |
| G2 | DONE | Two draft sentences and a documented number per town. |
| G3 | PARTLY | Runtime sources, visible attribution and remaining license evidence checked. |
| G4 | DONE | All seven curve inputs and limits explained from package metadata. |
| H1 | NOT DONE | Standard 21-run acceptance NOT TESTED. Run sheet supplied. |
| H2 | PARTLY | Two Easy drive starts observed. Full seven runs and odd-moment video NOT TESTED. |
| H3 | DONE | Five exploit or imbalance hypotheses and five player penalties documented, with proof status. |
| H4 | PARTLY | Starting coins and shop logic inspected. Five-run economy NOT TESTED. |
| H5 | NOT DONE | Full world collision and free-drive sweep NOT TESTED. |
| H6 | NOT DONE | Ten international coordinate builds NOT TESTED. Ten inputs supplied. |
| I1 | PARTLY | 12 English synthetic previews. Vorbis, mono, 22.05 kHz and nominal 48 kbps verified. Human listening and integration NOT TESTED. |
| I2 | DONE | Single-page A5 quick-start card with five supplied illustrations and 24 pt steps. |
| I3 | NOT DONE | Round 9 comparison and Letter/A4 live print previews NOT TESTED. Print plan supplied. |
| I4 | PARTLY | Shipped SVG icons and town thumbnails inventoried. Complete in-app image audit NOT TESTED. |
| I5 | PARTLY | Home labels and Easy drive names recorded. Complete accessible-name inventory NOT TESTED. |
| I6 | PARTLY | 24 shipped sound cues measured. Full in-context listening and any two missing cues NOT TESTED. |
| I7 | PARTLY | Devpost descriptions and 10 tags included. Gallery uses lab captures. |
| I8 | PARTLY | Role and AI disclosure drafts included. Team allocations and approval pending. |
| I9 | PARTLY | Accessibility and privacy drafts included. Round 9 comparison and live privacy tests pending. |
| I10 | DONE | 15 judge questions and answers. |
| J1 | DONE | Timed smoke checklist with expected behavior. |
| J2 | DONE | 90-minute regression with expected behavior and cleanup. |
| J3 | DONE | Device inventory and assignment fields. Physical devices unassigned. |
| J4 | DONE | Reproduction template and DevTools commands. |

Stretch tasks are outside the current acceptance status.
