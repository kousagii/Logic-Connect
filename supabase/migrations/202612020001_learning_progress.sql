-- Append-only attempt events make merges idempotent and preserve completed work.
create table public.challenge_attempts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id text not null check (challenge_id in (
    'predict-and','predict-or','predict-not','predict-xor','predict-nand',
    'gate-and','gate-or','gate-xor','gate-invert','connect-and','connect-nand','connect-quiet'
  )),
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index challenge_attempts_user_created_idx on public.challenge_attempts(user_id, created_at desc);
alter table public.challenge_attempts enable row level security;
revoke all on public.challenge_attempts from anon, authenticated;
grant select, insert on public.challenge_attempts to authenticated;
create policy "Read own attempts" on public.challenge_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Append own attempts" on public.challenge_attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- No update or delete grants: individual attempts are immutable learning events.
