-- LEGACY UPGRADE ONLY: run once on an existing project, instead of schema.sql.
-- Supports original feedback-only and announcement/self-check-in schemas.
-- Preserves feedback, announcements, attendance, and already-issued user passes.
begin;

create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id    uuid default auth.uid() references auth.users (id) on delete set null,
  rating     smallint check (rating between 1 and 5),
  message    text not null check (char_length(message) between 3 and 2000)
);

alter table public.feedback enable row level security;

-- Signed-in users can add feedback as themselves, and nothing else.
drop policy if exists "Signed-in users can send feedback" on public.feedback;
create policy "Signed-in users can send feedback"
  on public.feedback for insert
  to authenticated
  with check (user_id = auth.uid());

-- Only organizers can read feedback. An organizer is a user whose app_metadata
-- contains {"role": "organizer"}. Set that in the dashboard (see docs/SETUP.md);
-- users can't edit app_metadata themselves.
drop policy if exists "Organizers can read feedback" on public.feedback;
create policy "Organizers can read feedback"
  on public.feedback for select
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'organizer');

revoke all on public.feedback from anon, authenticated;
grant insert, select on public.feedback to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('update', 'event')),
  title text not null check (char_length(trim(title)) between 1 and 200),
  body text not null check (char_length(trim(body)) between 1 and 10000),
  published_at timestamptz not null default now(),
  event_when text,
  location text,
  check (type <> 'event' or (
    event_when is not null and char_length(trim(event_when)) between 1 and 300
    and location is not null and char_length(trim(location)) between 1 and 300
  ))
);
create table if not exists public.event_check_ins (
  event_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists event_check_ins_user_idx on public.event_check_ins(user_id);
alter table public.announcements enable row level security;
alter table public.event_check_ins enable row level security;
revoke all on public.announcements, public.event_check_ins from anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant select on public.event_check_ins to authenticated;
drop policy if exists "Public announcements" on public.announcements;
create policy "Public announcements" on public.announcements for select to anon, authenticated using (true);
drop policy if exists "Own check-ins" on public.event_check_ins;
create policy "Own check-ins" on public.event_check_ins for select to authenticated using (user_id = (select auth.uid()));


drop function if exists public.check_in_to_event(uuid, text);
drop function if exists public.save_announcement(uuid, text, text, text, text, text, boolean);
drop table if exists private.event_codes;

-- Read protected metadata directly so role removal takes effect immediately.
create or replace function private.can_manage_announcements() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid()
    and raw_app_meta_data ->> 'role' in ('organizer', 'admin'));
$$;
revoke all on function private.can_manage_announcements() from public, anon, authenticated;

-- A user pass identifies an account. It is never an authentication credential.
-- Private storage allows the owner to retrieve the same pass across devices.
create table if not exists private.user_qr_passes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique,
  updated_at timestamptz not null default now()
);
alter table private.user_qr_passes enable row level security;
revoke all on private.user_qr_passes from public, anon, authenticated;

-- Independent of announcements so other features can authorize QR operations.
create or replace function public.can_scan_user_qr() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid()
    and raw_app_meta_data ->> 'role' in ('organizer', 'admin'));
$$;

create or replace function public.get_my_qr_pass(p_rotate boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if public.can_scan_user_qr() then raise exception 'Organizer accounts do not have QR passes' using errcode = '42501'; end if;
  insert into private.user_qr_passes(user_id, code)
    values (auth.uid(), 'hookem:user:v1:' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
    on conflict (user_id) do update set
      code = case when p_rotate then excluded.code else user_qr_passes.code end,
      updated_at = case when p_rotate then now() else user_qr_passes.updated_at end
    returning code into v_code;
  return v_code;
end;
$$;

-- Shared resolver for feature-specific database functions. It performs its own
-- authorization and locks the pass until the consuming transaction completes.
create or replace function private.resolve_user_qr(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid;
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  if p_code is null or p_code !~ '^hookem:user:v1:[a-f0-9]{64}$' then raise exception 'Invalid user QR'; end if;
  select p.user_id into v_user_id from private.user_qr_passes p
    join auth.users u on u.id = p.user_id
    where p.code = p_code and coalesce(u.raw_app_meta_data ->> 'role', '') not in ('organizer', 'admin')
    for share of p;
  if not found then raise exception 'Invalid user QR'; end if;
  return v_user_id;
end;
$$;

-- Read-only resolution for future organizer tools; it does not mark attendance.
create or replace function public.resolve_user_qr(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid;
begin
  v_user_id := private.resolve_user_qr(p_code);
  return (select jsonb_build_object('userId', id, 'displayName',
    coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), nullif(raw_user_meta_data ->> 'name', ''), email, 'Attendee'))
    from auth.users where id = v_user_id);
end;
$$;


alter table public.event_check_ins
  add column if not exists recorded_by uuid references auth.users(id) on delete set null,
  add column if not exists source text not null default 'legacy_self_scan'
    check (source in ('legacy_self_scan', 'organizer_scan'));
alter table public.event_check_ins alter column source set default 'organizer_scan';
drop policy if exists "Organizers can read attendance" on public.event_check_ins;
create policy "Organizers can read attendance" on public.event_check_ins
  for select to authenticated using ((select public.can_scan_user_qr()));

create or replace function public.record_event_attendance(p_event_id uuid, p_user_qr text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid;
  v_timestamp timestamptz;
  v_already_present boolean;
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  perform 1 from public.announcements where id = p_event_id and type = 'event' for share;
  if not found then raise exception 'Event not found'; end if;
  v_user_id := private.resolve_user_qr(p_user_qr);
  insert into public.event_check_ins(event_id, user_id, recorded_by, source)
    values (p_event_id, v_user_id, auth.uid(), 'organizer_scan')
    on conflict (event_id, user_id) do update set
      checked_in_at = excluded.checked_in_at, recorded_by = excluded.recorded_by, source = excluded.source
      where event_check_ins.source = 'legacy_self_scan'
    returning checked_in_at into v_timestamp;
  v_already_present := not found;
  if v_already_present then
    select checked_in_at into v_timestamp from public.event_check_ins
      where event_id = p_event_id and user_id = v_user_id;
  end if;
  return (select jsonb_build_object('userId', id, 'displayName',
    coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), nullif(raw_user_meta_data ->> 'name', ''), email, 'Attendee'),
    'checkedInAt', v_timestamp, 'alreadyPresent', v_already_present) from auth.users where id = v_user_id);
end;
$$;

-- Announcements no longer generate or rotate QR codes.
create or replace function public.save_announcement(
  p_id uuid, p_type text, p_title text, p_body text, p_when text, p_location text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid := coalesce(p_id, gen_random_uuid()); v_previous_type text;
begin
  if not private.can_manage_announcements() then raise exception 'Permission denied' using errcode = '42501'; end if;
  if p_id is not null then
    select type into v_previous_type from public.announcements where id = p_id for update;
    if not found then raise exception 'Announcement not found'; end if;
    if v_previous_type = 'event' and p_type = 'update' and exists (
      select 1 from public.event_check_ins where event_id = p_id
    ) then raise exception 'An event with check-ins must remain an event'; end if;
    update public.announcements set type = p_type, title = trim(p_title), body = trim(p_body),
      event_when = case when p_type = 'event' then trim(p_when) end,
      location = case when p_type = 'event' then trim(p_location) end where id = p_id;
  else
    insert into public.announcements(id, type, title, body, event_when, location)
    values (v_id, p_type, trim(p_title), trim(p_body),
      case when p_type = 'event' then trim(p_when) end,
      case when p_type = 'event' then trim(p_location) end);
  end if;
  return jsonb_build_object('id', v_id);
end;
$$;

revoke all on function private.resolve_user_qr(text) from public, anon, authenticated;
revoke all on function public.can_scan_user_qr(), public.get_my_qr_pass(boolean),
  public.resolve_user_qr(text), public.record_event_attendance(uuid,text),
  public.save_announcement(uuid,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.can_scan_user_qr(), public.get_my_qr_pass(boolean),
  public.resolve_user_qr(text), public.record_event_attendance(uuid,text),
  public.save_announcement(uuid,text,text,text,text,text) to authenticated;
create or replace function public.delete_announcement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_announcements() then raise exception 'Permission denied' using errcode = '42501'; end if;
  delete from public.announcements where id = p_id;
  if not found then raise exception 'Announcement not found'; end if;
end;
$$;
revoke all on function public.delete_announcement(uuid) from public, anon, authenticated;
grant execute on function public.delete_announcement(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
