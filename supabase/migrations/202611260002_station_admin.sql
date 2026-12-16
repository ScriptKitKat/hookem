-- Station check-in admin: list who is checked in and unmark a scan.
-- Run after 202611260001_stations.sql. Safe to re-run.
begin;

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

notify pgrst, 'reload schema';
commit;
