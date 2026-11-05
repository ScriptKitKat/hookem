-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.

create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id    uuid default auth.uid() references auth.users (id) on delete set null,
  rating     smallint check (rating between 1 and 5),
  message    text not null check (char_length(message) between 3 and 2000)
);

alter table public.feedback enable row level security;

-- Signed-in users can add feedback as themselves, and nothing else.
create policy "Signed-in users can send feedback"
  on public.feedback for insert
  to authenticated
  with check (user_id = auth.uid());

-- Only organizers can read feedback. An organizer is a user whose app_metadata
-- contains {"role": "organizer"}. Set that in the dashboard (see SETUP.md);
-- users can't edit app_metadata themselves.
create policy "Organizers can read feedback"
  on public.feedback for select
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'organizer');
