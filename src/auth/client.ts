import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * The one Supabase client the game uses. It is created lazily (the library is only downloaded when the game is
 * configured for Supabase and someone needs it), and only when the two public settings are present, so a copy of
 * the game with no settings, or with no internet, never touches the network for accounts.
 */
type Env = Record<string, string | undefined>;

function env(): Env {
  return import.meta.env as Env;
}

export function supabaseSettings(e: Env = env()): { url: string; key: string } | null {
  const url = e.VITE_SUPABASE_URL?.trim();
  const key = e.VITE_SUPABASE_ANON_KEY?.trim();
  return url && key ? { url, key } : null;
}

export function supabaseConfigured(): boolean {
  return supabaseSettings() !== null;
}

let pending: Promise<SupabaseClient | null> | null = null;

export function getClient(): Promise<SupabaseClient | null> {
  const s = supabaseSettings();
  if (!s) return Promise.resolve(null);
  pending ??= import('@supabase/supabase-js')
    .then((m) => m.createClient(s.url, s.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }))
    .catch(() => null);
  return pending;
}
