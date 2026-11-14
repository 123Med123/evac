import type { SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import type { Wallet } from '../contracts';
import type { PlayMode } from '../game/highScores';
import { getClient } from './client';

/**
 * A signed-in player's saved progress: the wallet (coins, shop items, skin), best score in each mode, number of
 * runs and display name, stored in the `profiles` table (see supabase/accounts.sql). The game always plays from
 * the local wallet; signing in merges it with the saved copy so nothing earned on either side is lost, and
 * later changes are saved back.
 */

export interface Profile {
  displayName: string;
  wallet: Wallet | null;
  bestStandard: number;
  bestEasy: number;
  runs: number;
}

interface ProfileRow {
  user_id: string;
  display_name: string;
  progress: { wallet?: Partial<Wallet> | null } | null;
  best_standard: number;
  best_easy: number;
  runs: number;
}

const int = (n: unknown) => Math.max(0, Math.floor(Number(n) || 0));

export const emptyProfile = (name = 'Player'): Profile => ({ displayName: name, wallet: null, bestStandard: 0, bestEasy: 0, runs: 0 });

export function profileFromRow(r: ProfileRow): Profile {
  const w = r.progress?.wallet;
  return {
    displayName: r.display_name || 'Player',
    wallet: w ? { coins: int(w.coins), owned: { ...(w.owned ?? {}) }, equippedSkin: typeof w.equippedSkin === 'string' ? w.equippedSkin : 'default', bestScore: int(w.bestScore) } : null,
    bestStandard: int(r.best_standard),
    bestEasy: int(r.best_easy),
    runs: int(r.runs),
  };
}

export function profileToRow(userId: string, p: Profile): Omit<ProfileRow, 'progress'> & { progress: { wallet: Wallet | null }; updated_at: string } {
  return {
    user_id: userId,
    display_name: p.displayName.trim().slice(0, 24) || 'Player',
    progress: { wallet: p.wallet },
    best_standard: int(p.bestStandard),
    best_easy: int(p.bestEasy),
    runs: int(p.runs),
    updated_at: new Date().toISOString(),
  };
}

/**
 * Combine the wallet on this computer with the saved one. The larger coin balance and best score win, every shop
 * item either side owns is kept (with the larger count), and the saved skin is used if the player owns it.
 */
export function mergeWallets(local: Wallet, saved: Wallet | null): Wallet {
  if (!saved) return local;
  const owned: Record<string, number> = { ...local.owned };
  for (const [id, n] of Object.entries(saved.owned)) owned[id] = Math.max(owned[id] ?? 0, n);
  const skin = owned[saved.equippedSkin] ? saved.equippedSkin : local.equippedSkin;
  return { coins: Math.max(local.coins, saved.coins), owned, equippedSkin: skin, bestScore: Math.max(local.bestScore, saved.bestScore) };
}

export function mergeProfiles(local: Wallet, saved: Profile | null, name: string): Profile {
  return {
    displayName: saved?.displayName ?? name,
    wallet: mergeWallets(local, saved?.wallet ?? null),
    bestStandard: saved?.bestStandard ?? 0,
    bestEasy: saved?.bestEasy ?? 0,
    runs: saved?.runs ?? 0,
  };
}

/** After a run: raise the best score for that mode and count the run. */
export function withRun(p: Profile, mode: PlayMode, score: number): Profile {
  return {
    ...p,
    runs: p.runs + 1,
    bestStandard: mode === 'standard' ? Math.max(p.bestStandard, int(score)) : p.bestStandard,
    bestEasy: mode === 'easy' ? Math.max(p.bestEasy, int(score)) : p.bestEasy,
  };
}

export async function loadProfile(c: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data, error } = await c.from('profiles').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? profileFromRow(data as ProfileRow) : null;
}

export async function saveProfile(c: SupabaseClient, userId: string, p: Profile): Promise<void> {
  const { error } = await c.from('profiles').upsert(profileToRow(userId, p), { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------- the live copy the screens read

let current: Profile | null = null;
export type SyncStatus = 'idle' | 'syncing' | 'saved' | 'error';
let status: SyncStatus = 'idle';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export interface ProfileView {
  profile: Profile | null;
  status: SyncStatus;
}
let view: ProfileView = { profile: null, status: 'idle' as SyncStatus };
function publish(): void {
  view = { profile: current, status };
  notify();
}

export function useProfile(): ProfileView {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => view,
    () => view,
  );
}

/** Signed in: merge the local wallet with the saved profile, save the result, and return the merged wallet. */
export async function syncOnSignIn(userId: string, name: string, local: Wallet): Promise<Wallet> {
  status = 'syncing';
  publish();
  try {
    const c = await getClient();
    if (!c) throw new Error('offline');
    const merged = mergeProfiles(local, await loadProfile(c, userId), name);
    await saveProfile(c, userId, merged);
    current = merged;
    status = 'saved';
    publish();
    return merged.wallet ?? local;
  } catch {
    status = 'error';
    publish();
    return local;
  }
}

/** Save the latest wallet (and optionally a finished run) to the profile. Never throws. */
export async function pushProgress(userId: string, wallet: Wallet, run?: { mode: PlayMode; score: number }): Promise<void> {
  if (!current) return;
  let next: Profile = { ...current, wallet };
  if (run) next = withRun(next, run.mode, run.score);
  current = next;
  status = 'syncing';
  publish();
  try {
    const c = await getClient();
    if (!c) throw new Error('offline');
    await saveProfile(c, userId, next);
    status = 'saved';
  } catch {
    status = 'error';
  }
  publish();
}

export function clearProfile(): void {
  current = null;
  status = 'idle';
  publish();
}
