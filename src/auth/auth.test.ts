import type { Session } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Wallet } from '../contracts';
import { friendlyError, userFromSession, validEmail } from './auth';
import { supabaseSettings } from './client';
import { emptyProfile, mergeProfiles, mergeWallets, profileFromRow, profileToRow, withRun } from './profile';

const session = (user: Record<string, unknown>) => ({ access_token: 't', user }) as unknown as Session;
const wallet = (over: Partial<Wallet> = {}): Wallet => ({ coins: 100, owned: { default: 1 }, equippedSkin: 'default', bestScore: 500, ...over });

describe('sign-in helpers', () => {
  it('reads the player from an email, a social and a guest session', () => {
    expect(userFromSession(null)).toBeNull();
    expect(userFromSession(session({ id: 'a', email: 'joan.smith@mail.com', app_metadata: { provider: 'email' }, user_metadata: {} }))).toMatchObject({
      id: 'a',
      name: 'joan.smith',
      provider: 'email',
      guest: false,
    });
    expect(userFromSession(session({ id: 'b', email: 'x@y.com', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Joan Smith' } }))).toMatchObject({ name: 'Joan Smith', provider: 'google' });
    expect(userFromSession(session({ id: 'c', is_anonymous: true, app_metadata: {}, user_metadata: {} }))).toMatchObject({ name: 'Guest', provider: 'anonymous', guest: true });
  });

  it('caps long names at 24 characters', () => {
    const u = userFromSession(session({ id: 'd', email: 'z@z.com', user_metadata: { full_name: 'A'.repeat(60) } }));
    expect(u?.name).toHaveLength(24);
  });

  it('turns technical errors into plain language', () => {
    expect(friendlyError('Invalid login credentials')).toMatch(/do not match/);
    expect(friendlyError('User already registered')).toMatch(/already an account/);
    expect(friendlyError('Password should be at least 6 characters')).toMatch(/longer password/);
    expect(friendlyError('TypeError: Failed to fetch')).toMatch(/No internet/);
    expect(friendlyError('Unable to validate email address: invalid format')).toMatch(/valid email/);
    expect(friendlyError('New password should be different from the old password.')).toMatch(/not used before/);
    expect(friendlyError('???')).toMatch(/went wrong/);
  });

  it('checks email addresses', () => {
    expect(validEmail('a@b.co')).toBe(true);
    expect(validEmail(' joan@mail.com ')).toBe(true);
    expect(validEmail('joan@')).toBe(false);
    expect(validEmail('not an email')).toBe(false);
  });

  it('only turns accounts on when both Supabase settings are present', () => {
    expect(supabaseSettings({})).toBeNull();
    expect(supabaseSettings({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull();
    expect(supabaseSettings({ VITE_SUPABASE_URL: ' https://x.supabase.co ', VITE_SUPABASE_ANON_KEY: ' k ' })).toEqual({ url: 'https://x.supabase.co', key: 'k' });
  });
});

describe('saved progress', () => {
  it('keeps whatever is larger when this computer and the saved copy are merged', () => {
    const local = wallet({ coins: 300, owned: { default: 1, repair: 2 }, bestScore: 900 });
    const saved = wallet({ coins: 250, owned: { default: 1, repair: 1, skin_red: 1 }, equippedSkin: 'skin_red', bestScore: 1200 });
    const m = mergeWallets(local, saved);
    expect(m.coins).toBe(300);
    expect(m.bestScore).toBe(1200);
    expect(m.owned).toEqual({ default: 1, repair: 2, skin_red: 1 });
    expect(m.equippedSkin).toBe('skin_red');
  });

  it('does not equip a skin the player does not own, and returns the local wallet when nothing is saved', () => {
    expect(mergeWallets(wallet(), wallet({ equippedSkin: 'gold' })).equippedSkin).toBe('default');
    const local = wallet();
    expect(mergeWallets(local, null)).toBe(local);
  });

  it('starts a new profile from the local wallet', () => {
    const p = mergeProfiles(wallet({ coins: 7 }), null, 'Joan');
    expect(p.displayName).toBe('Joan');
    expect(p.wallet?.coins).toBe(7);
    expect(p.runs).toBe(0);
  });

  it('counts a run and raises only that mode best score', () => {
    const p = withRun(withRun(emptyProfile(), 'easy', 800), 'easy', 500);
    expect(p).toMatchObject({ runs: 2, bestEasy: 800, bestStandard: 0 });
    expect(withRun(p, 'standard', 1500)).toMatchObject({ runs: 3, bestEasy: 800, bestStandard: 1500 });
  });

  it('round-trips through the database row shape', () => {
    const p = { displayName: 'Joan', wallet: wallet({ coins: 42 }), bestStandard: 10, bestEasy: 20, runs: 3 };
    const row = profileToRow('u1', p);
    expect(row.user_id).toBe('u1');
    expect(row.progress.wallet?.coins).toBe(42);
    expect(profileFromRow(row)).toEqual(p);
  });

  it('copes with empty or damaged saved data', () => {
    const p = profileFromRow({ user_id: 'u', display_name: '', progress: null, best_standard: -5, best_easy: Number.NaN, runs: 2.9 });
    expect(p).toEqual({ displayName: 'Player', wallet: null, bestStandard: 0, bestEasy: 0, runs: 2 });
  });
});
