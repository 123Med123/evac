# Evac Friend B Round 10 engineering handoff

The private target repo at 073e064 or newer was unavailable. Work here used the exact supplied offline artifact, an older full source snapshot with 125 tests, and the supplied Home-only kit. The separate Round 9 brief was unavailable. No private repo changes, deployment or live database calls were made.

## Reproducible findings

- The attached release loads 544,927 encoded bytes from the three.js chunk on Home.
- The older-source lazy drive prototype shrank Home JS by 659,748 bytes, and first drive readiness regressed in both one-run lab samples. Treat that prototype as a starting point.
- The shipped Chennai / Velachery run reached shelter, but the bot never boarded the first passenger on either seed. The other six shipped towns and the practice valley rescued the passenger. Pressing Go at the incidental shelter let Velachery board the passenger, but delivery still failed by the six-minute cap.

Patch ZIPs are kept separate under patches/. Apply the older-source App.tsx replacement **only** to the exact older source snapshot, or port the diff manually. The benchmark and town harness are standalone Node scripts. See perf/RESULTS.md and towns/FAILURES.md.

| Task | Status | Evidence or gap |
| --- | --- | --- |
| 1.1 | NOT DONE | Target production Home and main.tsx unavailable for token extraction. |
| 1.2 | NOT DONE | Target modal hook and test contracts unavailable. |
| 1.3.1 Comfort | NOT DONE | Target screen source unavailable. |
| 1.3.2 Account | NOT DONE | Target screen source unavailable. |
| 1.3.3 Scores | NOT DONE | Target screen source unavailable. |
| 1.3.4 How to play | NOT DONE | Target screen source unavailable. |
| 1.3.5 Bags | NOT DONE | Target Easy and Standard screen source unavailable together. |
| 1.3.6 Results and Plan | NOT DONE | Target result and plan contracts unavailable. |
| 1.3.7 Shop | NOT DONE | Target Shop source unavailable. |
| 1.3.8 Loading and errors | NOT DONE | Target App.tsx unavailable. Prototype includes a lazy-drive fallback. |
| 1.4 | NOT DONE | Complete responsive matrix not run. Two prototype baseline captures only. |
| 2.1 | PARTLY | Older-source prototype, actual CDP evidence and 125 passing tests. Target caching and drive performance acceptance not met/verified. |
| 2.2 | PARTLY | Entry audio measured and deferred integration mapped. No target patch. |
| 2.3 | PARTLY | Inventoried shipped art. All seven thumbnails already under 40,000 bytes. Oversized UI files identified. No artwork changed. |
| 2.4 | PARTLY | Node/CDP script and both profiles run locally. Target-branch comparison and Windows release test NOT TESTED. |
| 3.1 | PARTLY | Exact compiled Easy assist exercised at 60 Hz and harness unit tests pass. Target Vitest integration unavailable. |
| 3.2 | DONE | Standalone CSV script accepts a folder of bundles compatible with the supplied release. |
| 3.3 | PARTLY | Seven shipped towns plus practice tested twice. Chennai failure documented. Round 9 and data/assist fix pending. |
| 4.1 | PARTLY | Client permission patterns documented. SQL policy and grants unavailable. |
| 4.2 | NOT DONE | Local case plan and read-only policy inventory prepared. Schema, fixture SQL, and local execution pending. |
| 4.3 | PARTLY | Client-visible gaps and conditional SQL patterns documented. No migration applied. |
| 4.4 | DONE | Judge-facing protection and limits summary supplied. |
| 5.1 | PARTLY | Architecture draft with diagrams checked against supplied artifacts. Current-branch verification pending. |
| 5.2 | PARTLY | 25 technical answers drafted. Current-branch verification pending. |
| 5.3 | PARTLY | Observed mismatches documented. Target README and Devpost unavailable. |
| 6.1 | NOT DONE | Target logical layout/hint fixes need current source. |
| 6.2 | NOT DONE | Target tap-target patch and full 390 px audit pending. |
| 6.3 | NOT DONE | Target labels and live announcements patch pending. |
| 6.4 | NOT DONE | Target keyboard/focus patch and axe verification pending. |
