import type { BagItem } from '../contracts';

/**
 * The final score of a run, built from named parts so the results screen can show where every point came from.
 *
 *   distance     points for ground covered (collected while driving)
 *   safety       500 for reaching a shelter for the first time
 *   rescues      bonus for each person delivered (faster delivery = more)
 *   bag          go-bag choices: 40 per essential packed, +150 for packing them all, -30 per time-wasting extra
 *   health       up to 300 for a car that is still in good shape once you are safe
 *   crashes      -40 per collision, at most -300
 *
 * Easy and Standard keep separate leaderboards (the cars are driven differently), so there is no multiplier.
 */

export interface ScoreInput {
  parts: { distance: number; safety: number; rescues: number };
  crashes: number;
  reachedSafety: boolean;
  health: number;
  maxHealth: number;
  packed: BagItem[];
  allItems: BagItem[];
}

export interface ScoreBreakdown {
  distance: number;
  safety: number;
  rescues: number;
  bag: number;
  health: number;
  crashes: number;
  total: number;
}

export const SCORE_RULES = {
  perEssential: 40,
  allEssentialsBonus: 150,
  perExtra: -30,
  healthMax: 300,
  perCrash: -40,
  crashFloor: -300,
} as const;

export function calculateFinalScore(i: ScoreInput): ScoreBreakdown {
  const essentials = i.allItems.filter((x) => x.essential);
  const essentialsPacked = i.packed.filter((x) => x.essential).length;
  const extras = i.packed.filter((x) => !x.essential).length;
  const bag =
    essentialsPacked * SCORE_RULES.perEssential +
    (essentials.length > 0 && essentialsPacked === essentials.length ? SCORE_RULES.allEssentialsBonus : 0) +
    extras * SCORE_RULES.perExtra;
  const health = i.reachedSafety && i.maxHealth > 0 ? Math.round(SCORE_RULES.healthMax * Math.max(0, Math.min(1, i.health / i.maxHealth))) : 0;
  const crashes = Math.max(SCORE_RULES.crashFloor, i.crashes * SCORE_RULES.perCrash) || 0; // (|| 0 turns -0 into 0)
  const distance = Math.round(i.parts.distance);
  const safety = Math.round(i.parts.safety);
  const rescues = Math.round(i.parts.rescues);
  const total = Math.max(0, distance + safety + rescues + bag + health + crashes);
  return { distance, safety, rescues, bag, health, crashes, total };
}

/** Labels for the results table, in display order. */
export const BREAKDOWN_ROWS: { key: Exclude<keyof ScoreBreakdown, 'total'>; label: string }[] = [
  { key: 'distance', label: 'Distance driven' },
  { key: 'safety', label: 'Reached a shelter' },
  { key: 'rescues', label: 'People rescued' },
  { key: 'bag', label: 'Go-bag choices' },
  { key: 'health', label: 'Car in good shape' },
  { key: 'crashes', label: 'Crashes' },
];
