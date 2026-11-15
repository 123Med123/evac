# Axe triage

Axe-core 4.14.0 completed all 27 sampled state/profile combinations on the hosted app. The sample covered 9 signed-out screens or states at each of 390, 768 and 1280 px. Dark ran at 390 and 1280, light at 768. All three profiles used normal contrast and 100% text. This does not independently compare theme and width. See the raw JSON for exact target selectors, individual checks and manual-review candidates. The CSV logs failing contrast pairs from axe and is not a full contrast coverage claim.

| Finding | Impact and evidence | Change |
|---|---|---|
| `.bits-blur` uses a prohibited accessible name | Serious. The generic tagline wrapper uses `aria-label` and its descendants are hidden from assistive technology. | Render the tagline once as an ordinary paragraph with readable text. Remove the wrapper's `aria-label` and the token-level `aria-hidden` when removing the split animation. |
| `.bits-blur > span[aria-hidden="true"]` is low contrast during some captures | Serious rule result. Axe sampled individual words while their entrance animation changed opacity. An invisible target at an intermediate frame can overstate the settled failure, but the rendered tagline is briefly unreadable. | Display the whole tagline at full intended opacity on first paint. Re-measure text against a solid backdrop and with imagery enabled. |
| `.home-kicker` | Serious rule result. The accent on the backdrop had failures in the sampled light theme. | Use a dark accent text token against a light opaque panel, or the ordinary foreground. Verify 4.5:1. |
| `.easy-kicker`, bag `h1`, `.easy-lead` | Serious rule result. Each was reported once. | Recheck after layout and theme settle. Use a solid surface behind the hero text and its scheme-specific high-contrast foreground. Keep the body copy at 4.5:1. |
| Comfort settings, `.a11y-row:nth-child(9) > .a11y-switch` | Serious rule result. The switch text failed in each sampled width. | Set explicit foreground and background for both checked states, using matching semantic tokens and a 4.5:1 text minimum. |
| Comfort settings, buttons named Smaller text and Bigger text | Serious. The visible A− and A+ content is absent from their accessible names. | Render “Smaller text” and “Bigger text” visibly and use that text as the name. This makes voice commands match what is shown. |
| Account and Comfort settings dialog focus escaped into Home | Manual browser result. See the keyboard map. | Contain focus with a native modal or a tested focus trap and inert background. Restore focus to the opener. |

The axe incomplete entries need manual visual review. Assertions about signed-in, results, driving, Plan and other unsampled states remain open. Run the extended profile once the private states can be opened with controlled test credentials and known run fixtures.
