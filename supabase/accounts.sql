-- Evac accounts and saved progress. Run AFTER supabase/schema.sql. Additive: the existing `scores` table keeps
-- every column and every rule it has; this only adds an optional owner and one new table.

-- 1) Scores may now belong to a signed-in player (null = a guest score, exactly as before).
alter table public.scores add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists scores_user_idx on public.scores (user_id, score desc);

-- Signed-in players use the `authenticated` role, so they need the same four rights the anon role has.
grant select, insert, delete on public.scores to authenticated;
revoke update on public.scores from authenticated;
grant update (name) on public.scores to authenticated;

drop policy if exists "signed-in players can read scores" on public.scores;
drop policy if exists "signed-in players can add their scores" on public.scores;
drop policy if exists "players can rename their own scores" on public.scores;
drop policy if exists "players can delete their own scores" on public.scores;

create policy "signed-in players can read scores" on public.scores for select to authenticated using (true);
-- A new score is either a guest score (no owner) or owned by the player who adds it.
create policy "signed-in players can add their scores" on public.scores for insert to authenticated
  with check (user_id is null or user_id = auth.uid());
create policy "players can rename their own scores" on public.scores for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "players can delete their own scores" on public.scores for delete to authenticated
  using (user_id = auth.uid());

-- Guests (anon role) may not claim someone else's identity on a new score.
drop policy if exists "scores can be added" on public.scores;
create policy "scores can be added" on public.scores for insert to anon with check (user_id is null);

-- 2) One profile row per player: display name, saved progress (coins, shop items, settings) and best scores.
create table if not exists public.profiles (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  display_name   text        not null default 'Player' check (char_length(display_name) between 1 and 24),
  progress       jsonb       not null default '{}'::jsonb,
  best_standard  integer     not null default 0 check (best_standard >= 0),
  best_easy      integer     not null default 0 check (best_easy >= 0),
  runs           integer     not null default 0 check (runs >= 0),
  updated_at     timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles are readable by their owner" on public.profiles;
drop policy if exists "profiles can be created by their owner" on public.profiles;
drop policy if exists "profiles can be changed by their owner" on public.profiles;
drop policy if exists "profiles can be deleted by their owner" on public.profiles;

create policy "profiles are readable by their owner" on public.profiles for select to authenticated using (user_id = auth.uid());
create policy "profiles can be created by their owner" on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy "profiles can be changed by their owner" on public.profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "profiles can be deleted by their owner" on public.profiles for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.profiles to authenticated;

-- 3) Guests may only rename or delete guest scores (no owner), never a signed-in player's score.
drop policy if exists "scores can be renamed" on public.scores;
drop policy if exists "scores can be deleted" on public.scores;
create policy "scores can be renamed" on public.scores for update to anon using (user_id is null) with check (user_id is null);
create policy "scores can be deleted" on public.scores for delete to anon using (user_id is null);
