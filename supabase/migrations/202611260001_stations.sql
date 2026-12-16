-- Stations: arrival, meals and sessions. For projects already set up with
-- schema.sql or migrations/202611250001_legacy_upgrade.sql. Run once; safe to re-run.
begin;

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

notify pgrst, 'reload schema';
commit;
