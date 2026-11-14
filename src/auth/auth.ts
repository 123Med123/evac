import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { getClient, supabaseConfigured } from './client';

/**
 * Sign-in for the game. Three ways in, all through Supabase Auth:
 *   1. email + password        (create account / sign in / forgot password)
 *   2. email magic link        (no password to remember: a link is emailed)
 *   3. guest                   (anonymous account: progress is saved, upgrade later)
 * Playing without signing in at all still works exactly as before (progress stays in this browser).
 */

export interface AuthUser {
  id: string;
  email?: string;
  name: string;
  /** email or anonymous */
  provider: string;
  guest: boolean;
}

export interface AuthState {
  /** off = this copy of the game has no Supabase settings; loading = checking for a saved sign-in. */
  status: 'off' | 'loading' | 'out' | 'in';
  user: AuthUser | null;
  busy: boolean;
  message: string;
  error: string;
  /** The player opened a password-reset link and must now choose a new password. */
  recovery: boolean;
}

let state: AuthState = { status: supabaseConfigured() ? 'loading' : 'off', user: null, busy: false, message: '', error: '', recovery: false };
let token: string | null = null;
const listeners = new Set<() => void>();

function set(patch: Partial<AuthState>): void {
  // Nothing changed: do not wake every screen that is watching.
  if ((Object.keys(patch) as (keyof AuthState)[]).every((k) => Object.is(state[k], patch[k]))) return;
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const getAuth = (): AuthState => state;
export const accessToken = (): string | null => token;
export const currentUserId = (): string | null => state.user?.id ?? null;

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getAuth,
    getAuth,
  );
}

/** Turn a Supabase session into the small user record the screens need. */
export function userFromSession(s: Session | null): AuthUser | null {
  const u = s?.user;
  if (!u) return null;
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const guest = u.is_anonymous === true;
  const named = [meta.full_name, meta.name, meta.display_name].find((v): v is string => typeof v === 'string' && v.trim().length > 0);
  const name = named?.trim() || u.email?.split('@')[0] || (guest ? 'Guest' : 'Player');
  const provider = guest ? 'anonymous' : (u.app_metadata?.provider as string | undefined) ?? 'email';
  return { id: u.id, email: u.email ?? undefined, name: name.slice(0, 24), provider, guest };
}

function apply(session: Session | null): void {
  token = session?.access_token ?? null;
  const user = userFromSession(session);
  set({ status: user ? 'in' : 'out', user, busy: false });
}

/** Plain-language versions of the errors people actually hit. */
export function friendlyError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('invalid login')) return 'That email and password do not match. Check them and try again.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'There is already an account with that email. Try signing in instead.';
  if (m.includes('password') && (m.includes('least') || m.includes('weak') || m.includes('short'))) return 'Please choose a longer password (at least 8 characters).';
  if (m.includes('email not confirmed')) return 'Please open the email we sent you and confirm your address first.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Please wait a minute and try again.';
  if (m.includes('anonymous') && m.includes('disabled')) return 'Guest accounts are not switched on for this game yet.';
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed')) return 'No internet connection. You can still play without signing in.';
  if (m.includes('valid email') || m.includes('invalid email') || m.includes('invalid format')) return 'Please type a valid email address.';
  if (m.includes('different from the old')) return 'Please choose a password you have not used before.';
  return 'Something went wrong. Please try again.';
}

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

let started = false;

/** Call once at start-up: restores a saved sign-in and follows sign-ins and sign-outs. */
export async function initAuth(): Promise<void> {
  if (started || !supabaseConfigured()) return;
  started = true;
  const c = await getClient();
  if (!c) {
    set({ status: 'out' });
    return;
  }
  try {
    const { data } = await c.auth.getSession();
    apply(data.session);
  } catch {
    set({ status: 'out' });
  }
  c.auth.onAuthStateChange((event, session) => {
    apply(session);
    if (event === 'PASSWORD_RECOVERY') set({ recovery: true });
  });
}

async function run(work: (c: NonNullable<Awaited<ReturnType<typeof getClient>>>) => Promise<{ error: { message: string } | null; note?: string }>): Promise<boolean> {
  set({ busy: true, error: '', message: '' });
  const c = await getClient();
  if (!c) {
    set({ busy: false, error: friendlyError('failed to fetch') });
    return false;
  }
  try {
    const r = await work(c);
    if (r.error) {
      set({ busy: false, error: friendlyError(r.error.message) });
      return false;
    }
    set({ busy: false, message: r.note ?? '' });
    return true;
  } catch (e) {
    set({ busy: false, error: friendlyError(e instanceof Error ? e.message : '') });
    return false;
  }
}

const here = () => `${window.location.origin}${window.location.pathname}`;

export const signUpEmail = (email: string, password: string, name: string) =>
  run(async (c) => {
    const { data, error } = await c.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim().slice(0, 24) }, emailRedirectTo: here() } });
    return { error, note: !error && !data.session ? 'Almost done: we emailed you a link. Open it to confirm your address, then sign in.' : undefined };
  });

export const signInEmail = (email: string, password: string) => run(async (c) => ({ error: (await c.auth.signInWithPassword({ email: email.trim(), password })).error }));

export const sendMagicLink = (email: string) =>
  run(async (c) => ({
    error: (await c.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: here() } })).error,
    note: 'We emailed you a sign-in link. Open it on this computer.',
  }));

export const signInGuest = () => run(async (c) => ({ error: (await c.auth.signInAnonymously()).error }));

export const resetPassword = (email: string) =>
  run(async (c) => ({ error: (await c.auth.resetPasswordForEmail(email.trim(), { redirectTo: here() })).error, note: 'If that address has an account, we emailed a link to choose a new password.' }));

export async function signOut(): Promise<void> {
  const c = await getClient();
  try {
    await c?.auth.signOut();
  } catch {
    /* signing out locally below is enough */
  }
  apply(null);
}

export function clearAuthMessages(): void {
  set({ error: '', message: '' });
}

/** A guest keeps their progress and turns it into a full account by adding an email and password. */
export const upgradeGuest = (email: string, password: string) =>
  run(async (c) => ({
    error: (await c.auth.updateUser({ email: email.trim(), password })).error,
    note: 'Saved. Your progress now belongs to this email address.',
  }));

/** After opening a password-reset link: save the new password and carry on signed in. */
export const setNewPassword = (password: string) =>
  run(async (c) => {
    const r = await c.auth.updateUser({ password });
    if (!r.error) set({ recovery: false });
    return { error: r.error, note: 'Your new password is saved. You are signed in.' };
  });

export function endRecovery(): void {
  set({ recovery: false });
}
