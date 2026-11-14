-- Evac high scores. Run this once in the Supabase SQL editor (Project -> SQL Editor -> New query).

create table if not exists public.scores (
  id          uuid primary key default gen_random_uuid(),
  name        text        not null check (char_length(name) between 1 and 24),
  score       integer     not null check (score >= 0 and score <= 1000000),
  mode        text        not null check (mode in ('standard', 'easy')),
  town        text        not null default '',
  rescues     integer     not null default 0 check (rescues >= 0),
  breakdown   jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists scores_mode_score_idx on public.scores (mode, score desc);

alter table public.scores enable row level security;

-- The game runs in the browser with the public (anon) key, so the anon role needs these four rights.
-- Only the name column can be edited afterwards: a score is a record of what happened.
drop policy if exists "scores are readable" on public.scores;
drop policy if exists "scores can be added" on public.scores;
drop policy if exists "scores can be renamed" on public.scores;
drop policy if exists "scores can be deleted" on public.scores;

create policy "scores are readable" on public.scores for select to anon using (true);
create policy "scores can be added" on public.scores for insert to anon with check (true);
create policy "scores can be renamed" on public.scores for update to anon using (true) with check (true);
create policy "scores can be deleted" on public.scores for delete to anon using (true);

revoke update on public.scores from anon;
grant  update (name) on public.scores to anon;
grant select, insert, delete on public.scores to anon;
