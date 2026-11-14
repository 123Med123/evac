# Home motion specification

Drive animation and flood simulation are outside this Home specification. Use the same static Home state when the OS requests reduced motion or the in-game Calm screen option is enabled. Both should take effect while Home is open. Apply the calmer variant at first paint if the player has already chosen it.

| Current effect | Proposed default | Calm screen / reduced motion |
|---|---|---|
| Drifting aurora | Remove continuous drift. Show the corresponding static flooded-street illustration. | Same static illustration. |
| Shiny title | Remove the shine. Show the title at full opacity from first paint. | Same static title. |
| Blur-in tagline | Remove blur. Show the tagline immediately. | Same static tagline. |
| Count-up coin and best score | Display the current number immediately. On a later change, briefly tint its background for 280 ms using `ease-out`. Keep the number readable for the whole effect and use tabular numerals. | Update the value and its accessible text immediately, without a tint animation. |
| Spotlight cards | Replace pointer-following spotlights with a 160 ms `ease-out` border-colour transition. Provide a static focus outline for keyboard users. | Change border colour immediately, with the same focus outline. |
| Glowing primary button | Remove the glow and pulse. Use a 140 ms `ease-out` transition for deliberate hover or press. Keep focus immediate. | Show hover, press and focus colours immediately. |
| Staggered cards | Show all cards from first paint. | Same immediate display. |
| Automatic day/night transition | Crossfade background, border and foreground colours together over 600 ms `ease-in-out`. Honour Keep one colour theme. Maintain text contrast at either endpoint and through the transition. | Use the selected or current theme without transitions. If Calm screen is intended to stop automatic theme changes altogether, align that behaviour with Keep one colour theme and label it in the settings. |

Verify by opening Home with keyboard focus on each primary action. Enable Calm screen and repeat. Then disable Calm screen, apply OS reduced motion and repeat. Menu and dialog focus, screen reader status text, and button states should behave the same in each run.
