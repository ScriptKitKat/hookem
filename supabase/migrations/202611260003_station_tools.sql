-- Station tools: unmark audit log, station admin and CSV export.
-- Run after 202611260001_stations.sql and 202611260002_station_admin.sql. Safe to re-run.
begin;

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
