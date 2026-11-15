# Live run notes

| Check | Observed result |
|---|---|
| Practice valley start | Home, Easy mode town selection, Drinking water, bag exit, GO and the opening HUD succeeded. |
| Neighbour pickup | The goal changed from picking the neighbour up to taking the passenger to shelter. |
| Shelter arrival | The shelter approach was visible. Later the HUD showed one person helped, 1,128 points, and a Finish button. |
| Results | The original test timed out waiting for automatic Results. This was a harness assumption. The updated spec now uses the Finish button. The revised end-to-end result is unverified. |
| Town matrix | The initial CLI catalog read was blocked by DNS. The spec now fetches the catalog in the browser and logs each town separately. End-to-end coverage across all seven towns is unverified. |
| Guest and controlled email | No new completed account test is asserted in this milestone. Earlier rounds separately verified guest sign-in. |
| Local build and launcher | NOT TESTED. New release bytes and SHA-256 are unavailable, and PowerShell was not installed on the supplied Mac. |
| Score CRUD | NOT TESTED. No score was written. The test is opt-in with cleanup and should use an isolated dataset. |

The attached browser trace is from the unsigned Practice valley attempt. It retains the interaction and network records, with screencast frames sampled to reduce file size. Local user paths were replaced. View it with `npx playwright show-trace`.
