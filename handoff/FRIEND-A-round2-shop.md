# Friend A, round 2: Shop screen + light mode for your screens

The hackathon added required features: a **score**, a **health bar** (the game only ends at 0 health), **light/dark mode that auto-switches every 30 seconds**, and (for seniors) a **shop to buy and sell goods and skins**.

The core teammate is building the score, health and theme switching. **You build the Shop screen and make all your screens look right in light mode.** Paste Prompt 1 into a NEW ChatGPT chat, then Prompts 2 → 5. Use the Fix and Review prompts from your first pack as before.

**Checkpoints:** Shop.tsx + shop.css within ~1.5 h; light mode for all screens within ~2.5 h.

---

## Prompt 1: the brief (paste everything down to "Prompt 2")

I'm continuing work on **Evac**, a hackathon flood-evacuation game (React 18.3 + TypeScript 5.6 strict with `noUncheckedIndexedAccess`, Vite 5, plain CSS, **no new dependencies**). I already built `GoBag.tsx`/`goBag.css` and `PlanPage.tsx`/`plan.css` for it. Always give me **complete files**.

The hackathon added rules: a score, a health bar, light/dark mode that auto-switches every 30 seconds, and a **shop to buy and sell goods and skins**. A teammate handles the game logic. My new job:

### Task 1: `src/screens/Shop.tsx` + `src/screens/shop.css`
A shop overlay (a full-screen modal over the start screen or the game-over screen). It is **purely presentational**: the game owns all the rules and the wallet; my component only displays and calls back.

The contract (already in `src/contracts.ts`, never edit it):
```ts
export type ShopCategory = 'upgrade' | 'consumable' | 'skin';
export interface ShopItem {
  id: string; name: string; emoji: string; category: ShopCategory;
  price: number;          // coins. Selling refunds half (rounded down).
  description: string;    // one short sentence
  maxOwned: number;       // upgrades & skins: 1; consumables stack
  color?: string;         // skins only: the car paint colour
}
export interface Wallet {
  coins: number;
  owned: Record<string, number>;   // item id -> how many owned
  equippedSkin: string;            // id of the equipped skin
  bestScore: number;
}
export interface ShopProps {
  items: ShopItem[];
  wallet: Wallet;
  onBuy: (id: string) => string | null;    // error message to show, or null on success
  onSell: (id: string) => string | null;
  onEquip: (id: string) => string | null;
  onClose: () => void;
}
```
Export: `export function Shop(props: ShopProps): JSX.Element`

The real catalogue (`src/game/shopItems.ts`), for testing:
```ts
export const SHOP_ITEMS: ShopItem[] = [
  { id: 'snorkel', name: 'Raised air intake', emoji: '🤿', category: 'upgrade', price: 300, maxOwned: 1, description: 'Water damages the car 35% less.' },
  { id: 'tyres', name: 'All-terrain tyres', emoji: '🛞', category: 'upgrade', price: 250, maxOwned: 1, description: '15% higher top speed.' },
  { id: 'chassis', name: 'Reinforced chassis', emoji: '🛡️', category: 'upgrade', price: 400, maxOwned: 1, description: '+30 max health.' },
  { id: 'repair', name: 'Repair kit', emoji: '🧰', category: 'consumable', price: 80, maxOwned: 5, description: 'Press R while driving: +40 health.' },
  { id: 'skin-classic', name: 'Classic red', emoji: '🚗', category: 'skin', price: 0, maxOwned: 1, color: '#d63c3c', description: 'The family car.' },
  { id: 'skin-rescue', name: 'Rescue orange', emoji: '🧡', category: 'skin', price: 150, maxOwned: 1, color: '#ff7a1a', description: 'Hard to miss in the rain.' },
  { id: 'skin-police', name: 'Patrol blue', emoji: '🚓', category: 'skin', price: 200, maxOwned: 1, color: '#2f6fff', description: 'Serve and protect.' },
  { id: 'skin-taxi', name: 'Taxi yellow', emoji: '🚕', category: 'skin', price: 200, maxOwned: 1, color: '#ffd23f', description: 'Your neighbour hails a ride.' },
  { id: 'skin-ambulance', name: 'Ambulance white', emoji: '🚑', category: 'skin', price: 250, maxOwned: 1, color: '#f2f4f7', description: 'Every rescue counts.' },
  { id: 'skin-gold', name: 'Gold flood legend', emoji: '🏆', category: 'skin', price: 1000, maxOwned: 1, color: '#d4a62a', description: 'For the true lifesaver.' },
];
```

Shop requirements:
- **Header:** "Shop", the coin balance (🪙, big and animated when it changes), the best score, and a close button (also closes on Esc).
- **Three tabs:** Upgrades, Supplies (consumables), Skins.
- **Each card:** emoji, name, description, price.
  - Show `Owned ×N` for consumables and `Owned` for others.
  - **Buy** is disabled when it can't be afforded, or when `owned >= maxOwned`.
  - **Sell** appears when owned, and shows the refund (half the price, rounded down).
  - Skins: draw a car swatch in `color` (a CSS car silhouette or a coloured rounded rectangle), and show **Equip** when owned but not equipped, or an "Equipped" badge.
  - The classic skin (price 0) can't be sold.
- **Feedback:** call the callback. If it returns a string, show it as an inline error toast. On success, play a quick CSS "purchase" animation on the card.
- **Accessibility:** a real dialog (`role="dialog"`, `aria-modal`, focus moved into it on open and returned on close, focus trapped), keyboard operable, and `prefers-reduced-motion` respected.
- **CSS:** every class prefixed `shop-`. No global selectors. Use the design tokens (`var(--bg)`, `--panel`, `--panel-2`, `--ink`, `--ink-2`, `--ink-3`, `--water`, `--danger`, `--warn`, `--safe`, `--accent`, `--radius`, `--font`).

### Task 2: light mode for ALL my screens
The app sets `<html data-theme="light">` or `<html data-theme="dark">` and flips it every 30 seconds. The main app redefines the tokens for light mode like this:
```css
:root[data-theme='light'] {
  --bg: #eef3f8; --panel: #ffffff; --panel-2: #e6edf5;
  --ink: #0d1b2a; --ink-2: rgb(13 27 42 / .7); --ink-3: rgb(13 27 42 / .45);
  --water: #0a6fd6; --water-deep: #0b4f9c; --danger: #d6363b; --warn: #b86e00; --safe: #12925e; --accent: #f2b705;
}
```
Problem: my `goBag.css` and `plan.css` contain **hard-coded dark colours** (e.g. `#18283a`, `#2b4057`, `#173652`, `#0a111c`). Those won't flip. Add `:root[data-theme='light'] .bag-…` and `:root[data-theme='light'] .plan-…` overrides (or switch the hard-coded colours to tokens) so every screen looks intentional in BOTH modes. Add a smooth `transition: background-color .6s, color .6s, border-color .6s` so the 30-second flip feels like a day/night change rather than a flash, disabled under reduced motion.

**Confirm you understand by listing the files you'll create or change. Don't write code yet.**

---

## Prompt 2: the shop screen
> Write complete `src/screens/Shop.tsx` and `src/screens/shop.css` to the spec. Make it feel like a polished game store: a big coin counter that ticks up and down when it changes, cards that lift on hover, a satisfying buy animation, owned/equipped badges, and the three categories as tabs (arrow-key navigable). Keep it purely presentational and call `props.onBuy/onSell/onEquip`, showing any returned error string. Then give me a test `App.tsx` with a fake wallet held in `useState` that implements the buy/sell/equip rules (enough coins, maxOwned, half refund, can't sell the classic skin, equip only if owned) so I can try it.

## Prompt 3: light mode
> Here are my current `goBag.css` and `plan.css`: [paste both files]. Add light-mode support as described in the brief (prefer replacing hard-coded colours with tokens; otherwise add `:root[data-theme='light']` overrides with `bag-`/`plan-` prefixed selectors). Also make `shop.css` correct in both themes. Add the smooth colour transitions with a reduced-motion fallback. Return complete files. Then add a button to my test `App.tsx` that toggles `document.documentElement.dataset.theme` so I can check both.

## Prompt 4: polish pass
> Review all three screens in BOTH themes as a picky game UI designer. Fix contrast (WCAG AA for text), spacing, and anything that looks off in light mode. Return complete files.

## Prompt 5: review (run before sending)
> Strict review: the contract is unchanged; strict TS is safe (no `any`, indexing guarded); classes are prefixed (`shop-`, `bag-`, `plan-`); there are no global selectors outside print; no dependencies were added; the dialog is accessible (focus trap, Esc, focus return); both themes pass contrast; reduced motion is respected. List the problems, then give corrected complete files.

---

**Send back:** `src/screens/Shop.tsx`, `src/screens/shop.css`, plus updated `src/screens/goBag.css` and `src/screens/plan.css` (and any other changed screen files).
