# Urdu RTL fixes to verify

This follows the observed Urdu bag and opening HUD from Round 10. A full Urdu run and Results remain unverified.

| Target | Proposed change |
|---|---|
| Bag count footer | Translate the full template with both counts. Keep each inserted number in a bidi-isolated span if needed. Avoid separate left-to-right count markup. |
| Drive route fallback and metrics | Localise the no-safe-road fallback, score, rescue count, and flood timer labels. Give visible fallback strings appropriate `lang` and `dir` until translations are ready. |
| Drive direction arrow | A physical left turn must still point to the player’s left in Urdu. Mirror decorative chevrons only, using an explicit decorative-icon class under `:dir(rtl)`. |
| Settings and bag groups | Use `padding-inline`, `margin-inline-start` and `text-align: start` for mirroring. Confirm the Urdu screen region has `lang="ur" dir="rtl"` and test Tab order independently of visual position. |
| Counts, key names and timer | Wrap inserted English key names or mixed numeric strings in `<bdi>`. Test 0, 10 and a timer such as 5:24. |
| Results | NOT TESTED. Apply the locale to the heading and score-breakdown group, then test visible metric alignment before changing CSS. |
