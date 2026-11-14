import type { ShopItem, Wallet } from '../contracts';
import { MAX_HEALTH, NO_MODS, type DriveMods } from './drive';
import { DEFAULT_SKIN, SHOP_ITEMS } from './shopItems';

/** Shop rules + persistence. The shop screen only displays; every rule lives here. */

const KEY = 'evac.wallet.v1';
/** Coins earned per point of score. */
export const COINS_PER_POINT = 0.1;

/** New players start with a welcome balance, so the shop (buy / sell upgrades and skins) can be tried straight away. */
export const WELCOME_COINS = 200;

export const newWallet = (): Wallet => ({ coins: WELCOME_COINS, owned: { [DEFAULT_SKIN]: 1 }, equippedSkin: DEFAULT_SKIN, bestScore: 0 });

export function loadWallet(): Wallet {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return newWallet();
    const w = JSON.parse(raw) as Partial<Wallet>;
    return {
      coins: Math.max(0, Math.floor(Number(w.coins) || 0)),
      owned: { [DEFAULT_SKIN]: 1, ...(w.owned ?? {}) },
      equippedSkin: typeof w.equippedSkin === 'string' ? w.equippedSkin : DEFAULT_SKIN,
      bestScore: Math.max(0, Math.floor(Number(w.bestScore) || 0)),
    };
  } catch {
    return newWallet();
  }
}

export function saveWallet(w: Wallet): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    /* storage blocked: the wallet lasts for this visit only */
  }
}

const find = (id: string, items: ShopItem[] = SHOP_ITEMS) => items.find((i) => i.id === id);
const owned = (w: Wallet, id: string) => w.owned[id] ?? 0;

export interface Result {
  wallet: Wallet;
  error: string | null;
}

export function buy(w: Wallet, id: string): Result {
  const item = find(id);
  if (!item) return { wallet: w, error: 'Unknown item.' };
  if (owned(w, id) >= item.maxOwned) return { wallet: w, error: item.maxOwned === 1 ? 'You already own this.' : `You can carry at most ${item.maxOwned}.` };
  if (w.coins < item.price) return { wallet: w, error: `Not enough coins (need ${item.price - w.coins} more).` };
  return { wallet: { ...w, coins: w.coins - item.price, owned: { ...w.owned, [id]: owned(w, id) + 1 } }, error: null };
}

export const sellPrice = (item: ShopItem): number => Math.floor(item.price / 2);

export function sell(w: Wallet, id: string): Result {
  const item = find(id);
  if (!item) return { wallet: w, error: 'Unknown item.' };
  if (owned(w, id) <= 0) return { wallet: w, error: "You don't own this." };
  if (id === DEFAULT_SKIN) return { wallet: w, error: 'The family car stays.' };
  const left = owned(w, id) - 1;
  const ownedNext = { ...w.owned, [id]: left };
  if (left <= 0) delete ownedNext[id];
  return {
    wallet: { ...w, coins: w.coins + sellPrice(item), owned: ownedNext, equippedSkin: w.equippedSkin === id && left <= 0 ? DEFAULT_SKIN : w.equippedSkin },
    error: null,
  };
}

export function equip(w: Wallet, id: string): Result {
  const item = find(id);
  if (!item || item.category !== 'skin') return { wallet: w, error: 'Only skins can be equipped.' };
  if (owned(w, id) <= 0) return { wallet: w, error: 'Buy it first.' };
  return { wallet: { ...w, equippedSkin: id }, error: null };
}

/** What the owned upgrades do to the car. */
export function modsFromWallet(w: Wallet): DriveMods {
  return {
    ...NO_MODS,
    speed: owned(w, 'tyres') ? 1.15 : 1,
    armour: owned(w, 'snorkel') ? 0.35 : 0,
    maxHealth: MAX_HEALTH + (owned(w, 'chassis') ? 30 : 0),
    repairKits: owned(w, 'repair'),
  };
}

export const skinColor = (w: Wallet): string => find(w.equippedSkin)?.color ?? '#d63c3c';

/** End of a run: bank coins from the score, keep unused repair kits, record the best score. */
export function settleRun(w: Wallet, score: number, kitsLeft: number): { wallet: Wallet; earned: number } {
  const earned = Math.floor(score * COINS_PER_POINT);
  const ownedNext = { ...w.owned };
  if (kitsLeft > 0) ownedNext.repair = kitsLeft;
  else delete ownedNext.repair;
  return { wallet: { ...w, coins: w.coins + earned, owned: ownedNext, bestScore: Math.max(w.bestScore, Math.round(score)) }, earned };
}
