# Triage for the tested build

ID | Where | Steps to reproduce | Expected | Actual | Severity | Evidence
---|---|---|---|---|---|---
R10-A01 | Offline launcher | Extract the attachment and start it on a machine without Node | Starts using built-in OS software | The Windows batch exits when `where node` fails. The Unix equivalent exited in a lab without Node on its PATH | blocker | `offline/evidence/launcher-results.json`
R10-A02 | Node offline launcher | Occupy port 5520 and start the supplied server | Open only the successful fallback listener | Original asks the browser to open both 5520 and 5521 | major | `offline/evidence/launcher-results.json`
R10-A03 | Offline static server | Request a nonexistent locale asset | Return an asset 404 | Returns the app shell HTML with status 200 | minor | `offline/evidence/launcher-results.json`
R10-A04 | Submitted ZIP | Inspect Unix mode on explicit `app/locales/` ZIP entry then extract on Linux | Directory accessible after extraction | Entry has no access bits. Scratch extraction required fixing permissions to inspect files | major | `offline/WRONG-WAYS.md`
R10-C01 | Easy Bag in Urdu | Select اردو under Comfort settings and open Easy Bag | Urdu screen follows RTL reading order | The screen retains its LTR structure and mixes Urdu and English | major | `translations/evidence/urdu-ellicott-bag.png`
R10-E01 | 390 px mobile layout | Inspect Home and Comfort controls at 390 px viewport | Controls meet the brief’s 44 × 44 px lab target | Multiple controls measure below that target | major | `touch/evidence/touch-portrait.json`

Privacy, score ownership, and numeric validation remain test questions. See `security/` for reproduction and cleanup steps.
