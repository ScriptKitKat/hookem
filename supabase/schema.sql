-- Complete current Supabase schema for NEW projects. Run this file once.
-- Includes feedback, announcements, personal QR passes, and organizer attendance.
-- Existing projects: run migrations/202611250001_legacy_upgrade.sql instead.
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
create policy "Signed-in users can send feedback"
  on public.feedback for insert
  to authenticated
  with check (user_id = auth.uid());

-- Only organizers can read feedback. An organizer is a user whose app_metadata
-- contains {"role": "organizer"}. Set that in the dashboard (see docs/SETUP.md);
-- users can't edit app_metadata themselves.
create policy "Organizers can read feedback"
  on public.feedback for select
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'organizer');

revoke all on public.feedback from anon, authenticated;
grant insert, select on public.feedback to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.announcements (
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
create table public.event_check_ins (
  event_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null,
  source text not null default 'organizer_scan' check (source in ('legacy_self_scan', 'organizer_scan')),
  primary key (event_id, user_id)
);
create index event_check_ins_user_idx on public.event_check_ins(user_id);
alter table public.announcements enable row level security;
alter table public.event_check_ins enable row level security;
revoke all on public.announcements, public.event_check_ins from anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant select on public.event_check_ins to authenticated;
create policy "Public announcements" on public.announcements for select to anon, authenticated using (true);
create policy "Own check-ins" on public.event_check_ins for select to authenticated using (user_id = (select auth.uid()));

-- Read protected metadata directly so role removal takes effect immediately.
create function private.can_manage_announcements() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid()
    and raw_app_meta_data ->> 'role' in ('organizer', 'admin'));
$$;
revoke all on function private.can_manage_announcements() from public, anon, authenticated;

-- A user pass identifies an account. It is never an authentication credential.
-- Private storage allows the owner to retrieve the same pass across devices.
create table private.user_qr_passes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique,
  updated_at timestamptz not null default now()
);
alter table private.user_qr_passes enable row level security;
revoke all on private.user_qr_passes from public, anon, authenticated;

-- Independent of announcements so other features can authorize QR operations.
create function public.can_scan_user_qr() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid()
    and raw_app_meta_data ->> 'role' in ('organizer', 'admin'));
$$;

create function public.get_my_qr_pass(p_rotate boolean default false) returns text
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
create function private.resolve_user_qr(p_code text) returns uuid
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
create function public.resolve_user_qr(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid;
begin
  v_user_id := private.resolve_user_qr(p_code);
  return (select jsonb_build_object('userId', id, 'displayName',
    coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), nullif(raw_user_meta_data ->> 'name', ''), email, 'Attendee'))
    from auth.users where id = v_user_id);
end;
$$;

create policy "Organizers can read attendance" on public.event_check_ins
  for select to authenticated using ((select public.can_scan_user_qr()));

create function public.record_event_attendance(p_event_id uuid, p_user_qr text) returns jsonb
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
create function public.save_announcement(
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
create function public.delete_announcement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_announcements() then raise exception 'Permission denied' using errcode = '42501'; end if;
  delete from public.announcements where id = p_id;
  if not found then raise exception 'Announcement not found'; end if;
end;
$$;
revoke all on function public.delete_announcement(uuid) from public, anon, authenticated;
grant execute on function public.delete_announcement(uuid) to authenticated;

-- ===== Stations: arrival, meals and sessions =====
-- Staff scan attendee badges at a chosen station. One row per attendee per station;
-- the primary key is what stops double servings. Safe to run more than once.

create table if not exists public.stations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('arrival', 'meal', 'session')),
  name text not null check (char_length(trim(name)) between 1 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.station_check_ins (
  station_id uuid not null references public.stations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null,
  primary key (station_id, user_id)
);
create index if not exists station_check_ins_user_idx on public.station_check_ins(user_id);

alter table public.stations enable row level security;
alter table public.station_check_ins enable row level security;
revoke all on public.stations, public.station_check_ins from anon, authenticated;
-- Attendees read the schedule and their own check-ins. Nobody writes directly:
-- check-ins go through record_station_check_in, and stations are added by an
-- admin in the Supabase SQL editor (see docs/stations.md).
grant select on public.stations to authenticated;
grant select on public.station_check_ins to authenticated;

drop policy if exists "Signed-in users read stations" on public.stations;
create policy "Signed-in users read stations" on public.stations
  for select to authenticated using (true);
drop policy if exists "Own station check-ins" on public.station_check_ins;
create policy "Own station check-ins" on public.station_check_ins
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Organizers read station check-ins" on public.station_check_ins;
create policy "Organizers read station check-ins" on public.station_check_ins
  for select to authenticated using ((select public.can_scan_user_qr()));

create or replace function public.record_station_check_in(p_station_id uuid, p_user_qr text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid;
  v_timestamp timestamptz;
  v_already boolean;
  v_type text;
  v_name text;
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  select s.type, s.name into v_type, v_name from public.stations s where s.id = p_station_id for share;
  if not found then raise exception 'Station not found'; end if;
  v_user_id := private.resolve_user_qr(p_user_qr);
  insert into public.station_check_ins(station_id, user_id, recorded_by)
    values (p_station_id, v_user_id, auth.uid())
    on conflict (station_id, user_id) do nothing
    returning checked_in_at into v_timestamp;
  v_already := not found;
  if v_already then
    select c.checked_in_at into v_timestamp from public.station_check_ins c
      where c.station_id = p_station_id and c.user_id = v_user_id;
  end if;
  return (select jsonb_build_object('userId', u.id,
    'displayName', coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), u.email, 'Attendee'),
    'stationName', v_name, 'stationType', v_type,
    'checkedInAt', v_timestamp, 'alreadyCheckedIn', v_already)
    from auth.users u where u.id = v_user_id);
end;
$$;

-- One row per station with its check-in count, for the organizer totals view.
create or replace function public.station_totals()
returns table(station_id uuid, station_name text, station_type text, window_start timestamptz, window_end timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  return query
    select s.id, s.name, s.type, s.starts_at, s.ends_at, count(c.user_id)
    from public.stations s
    left join public.station_check_ins c on c.station_id = s.id
    group by s.id, s.name, s.type, s.starts_at, s.ends_at
    order by s.starts_at, s.name;
end;
$$;

revoke all on function public.record_station_check_in(uuid, text), public.station_totals() from public, anon, authenticated;
grant execute on function public.record_station_check_in(uuid, text), public.station_totals() to authenticated;

-- ===== Station check-in admin: see who is checked in, and unmark by mistake =====
-- Organizer/admin only. Removing a row also clears it on the attendee's own page.

create or replace function public.station_attendees(p_station_id uuid)
returns table(attendee_id uuid, attendee_name text, attendee_email text, scanned_at timestamptz, scanned_by_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  return query
    select c.user_id,
      coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), u.email::text, 'Attendee'),
      u.email::text,
      c.checked_in_at,
      coalesce(nullif(r.raw_user_meta_data ->> 'full_name', ''), nullif(r.raw_user_meta_data ->> 'name', ''), r.email::text)
    from public.station_check_ins c
    join auth.users u on u.id = c.user_id
    left join auth.users r on r.id = c.recorded_by
    where c.station_id = p_station_id
    order by c.checked_in_at desc;
end;
$$;

create or replace function public.remove_station_check_in(p_station_id uuid, p_user_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_removed integer;
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  delete from public.station_check_ins where station_id = p_station_id and user_id = p_user_id;
  get diagnostics v_removed = row_count;
  return v_removed > 0;
end;
$$;

revoke all on function public.station_attendees(uuid), public.remove_station_check_in(uuid, uuid) from public, anon, authenticated;
grant execute on function public.station_attendees(uuid), public.remove_station_check_in(uuid, uuid) to authenticated;

-- ===== Station tools: unmark audit log, station admin, CSV export =====
-- All functions are organizer/admin only and checked inside the database.

-- Audit log: one row per unmarked check-in. Names are copied in, so the log stays
-- readable if an account or station is later deleted.
create table if not exists public.station_check_in_removals (
  id uuid primary key default gen_random_uuid(),
  station_id uuid references public.stations(id) on delete set null,
  station_name text not null,
  user_id uuid references auth.users(id) on delete set null,
  user_name text not null,
  user_email text,
  original_checked_in_at timestamptz not null,
  original_recorded_by uuid references auth.users(id) on delete set null,
  removed_by uuid references auth.users(id) on delete set null,
  removed_by_name text,
  removed_at timestamptz not null default now()
);
create index if not exists station_check_in_removals_removed_at_idx on public.station_check_in_removals(removed_at desc);

alter table public.station_check_in_removals enable row level security;
revoke all on public.station_check_in_removals from anon, authenticated;
grant select on public.station_check_in_removals to authenticated;
drop policy if exists "Organizers read unmark log" on public.station_check_in_removals;
create policy "Organizers read unmark log" on public.station_check_in_removals
  for select to authenticated using ((select public.can_scan_user_qr()));

-- Unmarking now also writes the audit row, in the same transaction.
create or replace function public.remove_station_check_in(p_station_id uuid, p_user_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.station_check_ins%rowtype;
  v_station_name text;
  v_user_name text;
  v_user_email text;
  v_actor_name text;
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  delete from public.station_check_ins where station_id = p_station_id and user_id = p_user_id returning * into v_row;
  if not found then return false; end if;
  select s.name into v_station_name from public.stations s where s.id = p_station_id;
  select coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), u.email::text, 'Attendee'), u.email::text
    into v_user_name, v_user_email from auth.users u where u.id = p_user_id;
  select coalesce(nullif(a.raw_user_meta_data ->> 'full_name', ''), nullif(a.raw_user_meta_data ->> 'name', ''), a.email::text)
    into v_actor_name from auth.users a where a.id = auth.uid();
  insert into public.station_check_in_removals(station_id, station_name, user_id, user_name, user_email, original_checked_in_at, original_recorded_by, removed_by, removed_by_name)
    values (p_station_id, coalesce(v_station_name, 'Unknown station'), p_user_id, coalesce(v_user_name, 'Attendee'), v_user_email, v_row.checked_in_at, v_row.recorded_by, auth.uid(), v_actor_name);
  return true;
end;
$$;

create or replace function public.station_unmark_log(p_limit integer default 50)
returns table(log_removed_at timestamptz, log_station_name text, log_user_name text, log_user_email text, log_scanned_at timestamptz, log_removed_by text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  return query
    select r.removed_at, r.station_name, r.user_name, r.user_email, r.original_checked_in_at, r.removed_by_name
    from public.station_check_in_removals r
    order by r.removed_at desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- Station admin. p_id null adds a station; otherwise it edits that one. Times are Austin local time.
create or replace function public.save_station(p_id uuid, p_type text, p_name text, p_starts_local timestamp, p_ends_local timestamp) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_name text := trim(coalesce(p_name, ''));
  v_start timestamptz;
  v_end timestamptz;
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  if p_type is null or p_type not in ('arrival', 'meal', 'session') then raise exception 'Invalid station type'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 120 then raise exception 'Invalid station name'; end if;
  if p_starts_local is null or p_ends_local is null then raise exception 'Start and end times are required'; end if;
  v_start := p_starts_local at time zone 'America/Chicago';
  v_end := p_ends_local at time zone 'America/Chicago';
  if v_end <= v_start then raise exception 'Station must end after it starts'; end if;
  if p_id is null then
    insert into public.stations(type, name, starts_at, ends_at) values (p_type, v_name, v_start, v_end) returning id into v_id;
  else
    update public.stations set type = p_type, name = v_name, starts_at = v_start, ends_at = v_end where id = p_id returning id into v_id;
    if not found then raise exception 'Station not found'; end if;
  end if;
  return v_id;
end;
$$;

-- Deleting a station deletes its check-ins, so it refuses unless told that is intended.
-- Returns how many check-ins were removed with it.
create or replace function public.delete_station(p_id uuid, p_delete_check_ins boolean default false) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  perform 1 from public.stations s where s.id = p_id for update;
  if not found then raise exception 'Station not found'; end if;
  select count(*) into v_count from public.station_check_ins c where c.station_id = p_id;
  if v_count > 0 and not coalesce(p_delete_check_ins, false) then raise exception 'Station has check-ins'; end if;
  delete from public.stations where id = p_id;
  return v_count;
end;
$$;

-- CSV export: one row per check-in. p_station_id null means every station.
create or replace function public.station_export(p_station_id uuid default null)
returns table(export_station_name text, export_station_type text, export_station_start timestamptz, export_attendee_name text, export_attendee_email text, export_scanned_at timestamptz, export_scanned_by text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_scan_user_qr() then raise exception 'Permission denied' using errcode = '42501'; end if;
  return query
    select s.name, s.type, s.starts_at,
      coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), nullif(u.raw_user_meta_data ->> 'name', ''), u.email::text, 'Attendee'),
      u.email::text,
      c.checked_in_at,
      coalesce(nullif(r.raw_user_meta_data ->> 'full_name', ''), nullif(r.raw_user_meta_data ->> 'name', ''), r.email::text)
    from public.station_check_ins c
    join public.stations s on s.id = c.station_id
    join auth.users u on u.id = c.user_id
    left join auth.users r on r.id = c.recorded_by
    where p_station_id is null or c.station_id = p_station_id
    order by s.starts_at, s.name, c.station_id, c.checked_in_at, c.user_id;
end;
$$;

revoke all on function
  public.remove_station_check_in(uuid, uuid), public.station_unmark_log(integer),
  public.save_station(uuid, text, text, timestamp, timestamp), public.delete_station(uuid, boolean),
  public.station_export(uuid)
  from public, anon, authenticated;
grant execute on function
  public.remove_station_check_in(uuid, uuid), public.station_unmark_log(integer),
  public.save_station(uuid, text, text, timestamp, timestamp), public.delete_station(uuid, boolean),
  public.station_export(uuid)
  to authenticated;

notify pgrst, 'reload schema';
commit;
