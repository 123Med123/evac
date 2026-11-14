# Friend A pack: Go-bag screen + Evacuation plan page

**Your job:** two 2D React screens and one data file for Evac. They get dropped into the main game unchanged, so the contract below must be followed exactly.

**How to use this pack**
1. Open a new ChatGPT chat. Paste **Prompt 1 (the brief)** in full.
2. Then paste Prompts 2 → 6, one at a time, as you finish each step. Test between steps.
3. If anything breaks, use the **Fix prompt**. Before handing in, run the **Review prompt**.
4. Send back only the files under "Deliverables". Checkpoints: `bagItems.ts` + `GoBag` within ~3 h, `PlanPage` within ~7 h.

---

## Prompt 1: the brief (paste everything from here down to "Prompt 2")

You are helping build **Evac**, a hackathon game (theme: Game Development). You type your real address, the game builds your actual neighbourhood in 3D from OpenStreetMap, a flood rises using real terrain, and you have to pack, drive out, and help a neighbour. At the end, players get a **printable personal evacuation plan** for their real address. That plan is the real-world problem we solve: most people have never planned how they'd evacuate.

A teammate is building the 3D game. **My job (with your help) is two self-contained 2D React screens plus one data file.** They will be dropped into the main project unchanged, so follow the contract exactly. Always give me **complete files**, never fragments or "rest unchanged".

### Tech rules (strict)
- React 18.3.1 + TypeScript 5.6 (strict mode, `noUncheckedIndexedAccess: true`), Vite 5. Function components and hooks only.
- **No new npm dependencies.** No Tailwind, no UI libraries, no icon packs. Plain CSS in the listed files, and emoji for icons.
- Every CSS class must be prefixed (`bag-` for the go-bag, `plan-` for the plan) so nothing collides. No global selectors (no `body`, `*`, bare `h1`), except inside `@media print` in plan.css.
- Use these design tokens, which the main app defines on `:root` (I'll keep a local `dev.css` copy for testing):
  ```css
  :root {
    --bg: #070b12; --panel: #0f1623; --panel-2: #151f30;
    --ink: #eef3fb; --ink-2: rgb(238 243 251 / .68); --ink-3: rgb(238 243 251 / .42);
    --water: #2f9cff; --water-deep: #0b4f9c; --danger: #ff5a5f; --warn: #ffb547; --safe: #3ddc97; --accent: #ffd166;
    --radius: 14px; --font: 'Space Grotesk Variable', system-ui, sans-serif;
  }
  ```
- The look is dark, bold and confident, like a polished indie game: generous spacing, big type for key numbers, subtle motion. It must not look like a default template.
- Accessible: real `<button>`s, `aria-pressed` on toggles, visible focus, keyboard-operable, respects `prefers-reduced-motion`.
- Must look right at 1280×720 and 1920×1080 (a laptop on a projector).

### The contract: `src/contracts.ts` (copied unchanged; never edit it)
```ts
export interface BagItem {
  id: string;
  label: string;
  emoji: string;
  /** Seconds it costs to find and pack (delays departure while the water rises). */
  seconds: number;
  /** On the official preparedness checklist; missing it shows up in the plan. */
  essential: boolean;
  /** One short sentence: why it matters (or why it's a trap). */
  why: string;
}

export interface BagResult {
  packedIds: string[];
  /** Sum of `seconds` of packed items. */
  delaySeconds: number;
}

/** A polyline in pixel coordinates of `PlanData.map.image`. */
export type PixelPath = [number, number][];

export interface PlanData {
  address: string;
  placeName: string;
  disaster: 'flood';
  outcome: 'escaped' | 'trapped' | 'swept';
  stats: {
    departureDelaySec: number;
    escapeTimeSec: number | null;
    distanceM: number;
    neighbourHelped: boolean;
    maxWaterDepthM: number;
  };
  map: {
    image: string;          // top-down PNG data URL of the neighbourhood, north up
    width: number;          // image pixel size
    height: number;
    yourRoute: PixelPath;   // all paths are in image pixel coordinates
    safestRoute: PixelPath;
    alternateRoute: PixelPath | null;
    home: [number, number];
    shelter: [number, number];
  };
  shelter: { name: string; kind: string; distanceM: number };
  alternateShelter: { name: string; kind: string; distanceM: number } | null;
  meetingPoint: { name: string };
  bag: { packed: BagItem[]; missedEssentials: BagItem[] };
  attribution: string;      // e.g. "© OpenStreetMap contributors" — must be shown on the map
}
```

### Deliverables
1. `src/game/bagItems.ts`: `export const BAG_ITEMS: BagItem[]`
2. `src/screens/GoBag.tsx` + `src/screens/goBag.css`
3. `src/screens/PlanPage.tsx` + `src/screens/plan.css`
4. `src/screens/mockPlan.ts` (test data)

### Spec: `bagItems.ts` (14–16 items)
- Essentials (`essential: true`) are based on the **Ready.gov "Build a Kit"** and **American Red Cross** survival-kit lists, with the source URLs in a comment at the top: water, non-perishable food, flashlight, first-aid kit, medications, phone charger/power bank, documents in a waterproof bag, cash, a whistle, a change of clothes, pet supplies.
- 3–4 **traps** (`essential: false`) that people really do waste time on: a games console, photo albums, a laptop, unplugging electronics. Give them big `seconds`.
- `seconds` is the realistic time to find and pack the item, 5–40. `why` is one punchy sentence.

### Spec: `GoBag.tsx`
```ts
export function GoBag(props: { items: BagItem[]; timeLimitSec?: number /* default 45 */; placeName: string; onDone: (r: BagResult) => void }): JSX.Element
```
- Story line: "A flash-flood warning just hit your phone. The water is rising. Grab what you need, then go."
- A grid of item cards (emoji, label, "+12 s"); click or tap toggles packed; `why` shows on hover or focus.
- A real countdown at the top; the **departure delay** (sum of packed seconds) shown big.
- A **water gauge** (pure CSS) that rises with the delay.
- A big, always-visible **"Leave now"** button. When the countdown hits 0, call `onDone` automatically.
- Don't reveal which items are essential during packing.

### Spec: `PlanPage.tsx`
```ts
export function PlanPage(props: { plan: PlanData; onPlayAgain: () => void; onNewAddress: () => void }): JSX.Element
```
**Debrief (on screen):**
- Outcome headline: "You made it out" / "Trapped by the water" / "Swept away". The swept variant adds the weather.gov fact about how little moving water can carry away a car; verify it and cite the URL in a comment.
- Stats row: packing time, escape time, distance, neighbour helped, deepest water.
- **The map:** `<img>` plus an overlaid `<svg viewBox="0 0 width height">` drawing:
  - `safestRoute` in green
  - `yourRoute` dashed white/yellow
  - `alternateRoute` dotted green
  - home and shelter pins
  - a legend, and `attribution` in the corner (required).
- 2–3 computed "What to change" insights: long packing time, missed essentials, neighbour not helped.
- Buttons: "Print my plan" (`window.print()`), "Play again", "Try another address".

**Printable plan:**
- "Flood evacuation plan" plus the address; black-on-white; fits 1–2 US Letter pages.
- The map with safest and alternate routes; primary and alternate shelter; meeting point.
- The go-bag checklist: every essential, ✓ for packed, missed ones highlighted.
- Blank lines to fill in by hand: family contacts, out-of-area contact, pet plan, medications.
- 4–5 flood rules from Ready.gov / weather.gov (sources in comments); "Emergency: 911 (US)"; date generated.
- `@media print` shows only the plan.

**Confirm you understand by listing the files you'll create and any questions. Don't write code yet.**

---

## Prompt 2: project setup + data file
> Give me the exact terminal commands to create a Vite 5 React-TS project named `evac-screens` that matches the tech rules (strict + noUncheckedIndexedAccess in tsconfig). Then give me complete files for `src/contracts.ts` (exactly as in the brief), `src/dev.css` (the tokens plus a dark body background, for testing only), and `src/game/bagItems.ts` with 15 items following the spec. Use real Ready.gov / Red Cross sources in the top comment. Finally, give me a minimal `src/App.tsx` that will let me switch between the two screens with a simple state machine (go-bag → plan) using mock data.

## Prompt 3: the go-bag screen
> Now write complete `src/screens/GoBag.tsx` and `src/screens/goBag.css` to the spec. Make it feel like a game under time pressure: the countdown and departure-delay numbers should be huge, packed cards should look clearly "in the bag", and the rising water gauge should animate smoothly (respecting prefers-reduced-motion). Use a single `setInterval` (or rAF) that is cleaned up on unmount, and make sure `onDone` can only fire once. Keyboard: Tab through the cards, Space/Enter toggles, and Enter on "Leave now" submits.

## Prompt 4: mock data with a realistic map
> Write complete `src/screens/mockPlan.ts` exporting `async function makeMockPlan(): Promise<PlanData>`. It should draw a fake top-down neighbourhood (1000×700) on an offscreen canvas: dark ground, a grey street grid, a few building blocks, and a blue flooded area along one side. Then return it as a PNG data URL in `map.image`. Make `yourRoute`, `safestRoute` and `alternateRoute` follow the drawn streets (pixel coords), and fill every other field with believable values (outcome 'escaped', two missed essentials from BAG_ITEMS, etc.). Also give me a second variant, `outcome: 'swept'`, so I can test both headlines.

## Prompt 5: the plan page
> Now write complete `src/screens/PlanPage.tsx` and `src/screens/plan.css` to the spec. The map overlay must use an SVG with `viewBox="0 0 {width} {height}"` and `preserveAspectRatio` matching the image, so routes stay aligned at any size. The "What to change" insights are computed from the data, with no hard-coded text per scenario. The printable section is a separate block: on screen it shows as a styled "paper" card; in `@media print` everything else is hidden, and it prints black-on-white on US Letter with sensible page breaks (`break-inside: avoid` on sections). Cite Ready.gov / weather.gov URLs in comments for every safety rule.

## Prompt 6: polish pass
> Review both screens as a picky game UI designer. Improve the visual hierarchy, spacing and motion: entrance animations, a satisfying pack/unpack micro-interaction, and the outcome headline reveal, all with reduced-motion fallbacks. Keep every class prefixed and add no dependencies. Return complete files for anything you change.

## Fix prompt (use whenever something breaks)
> Here is the exact error / what I see: [paste the full error text or describe the screenshot]. Here is the current file: [paste the file]. Find the root cause and return the complete corrected file. Don't change the contract types or add dependencies.

## Review prompt (run before handing in)
> Act as a strict code reviewer. Check all my files against the brief: the contract is unchanged; TypeScript is strict-safe (no `any`, and array indexing is guarded for noUncheckedIndexedAccess); there are no global CSS selectors outside print; every class is prefixed; no dependencies were added; intervals are cleaned up; `onDone` fires once; the SVG overlay scales correctly; print shows only the plan; it's accessible (buttons, aria-pressed, focus, reduced motion); and every fact has a cited source. List the problems, then give corrected complete files.

---

## Done checklist
- [ ] `npx tsc --noEmit` shows zero errors; no new dependencies.
- [ ] The go-bag countdown auto-submits; the delay and water gauge update live.
- [ ] Routes stay aligned on the map at any window size.
- [ ] Print preview shows only the clean plan, black on white, on 1–2 pages.
- [ ] Sources are cited in comments for the checklist and the safety rules.

**Send back:** `src/game/bagItems.ts`, `src/screens/GoBag.tsx`, `src/screens/goBag.css`, `src/screens/PlanPage.tsx`, `src/screens/plan.css`, `src/screens/mockPlan.ts`.
