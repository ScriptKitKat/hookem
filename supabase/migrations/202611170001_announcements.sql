-- Run with the Supabase SQL editor, or supabase db push.
begin;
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
create table private.event_codes (
  event_id uuid primary key references public.announcements(id) on delete cascade,
  code_hash bytea not null
);
create table public.event_check_ins (
  event_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_check_ins_user_idx on public.event_check_ins(user_id);
alter table public.announcements enable row level security;
alter table public.event_check_ins enable row level security;
alter table private.event_codes enable row level security;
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

-- All writes go through these functions; direct API writes have no grants/policies.
create function public.save_announcement(
  p_id uuid, p_type text, p_title text, p_body text,
  p_when text, p_location text, p_rotate_code boolean default false
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_previous_type text;
  v_code text;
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
  if p_type = 'event' and (p_rotate_code or not exists (select 1 from private.event_codes where event_id = v_id)) then
    v_code := gen_random_uuid()::text || gen_random_uuid()::text;
    insert into private.event_codes(event_id, code_hash) values (v_id, sha256(convert_to(v_code, 'UTF8')))
      on conflict (event_id) do update set code_hash = excluded.code_hash;
  elsif p_type = 'update' then
    delete from private.event_codes where event_id = v_id;
  end if;
  return jsonb_build_object('id', v_id, 'code', v_code);
end;
$$;
create function public.delete_announcement(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_manage_announcements() then raise exception 'Permission denied' using errcode = '42501'; end if;
  delete from public.announcements where id = p_id;
  if not found then raise exception 'Announcement not found'; end if;
end;
$$;
create function public.check_in_to_event(p_event_id uuid, p_code text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_timestamp timestamptz;
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_code is null or char_length(p_code) > 512 then raise exception 'Invalid event code'; end if;
  -- Share locks serialize validation with code rotation, type changes and deletion.
  perform 1 from public.announcements where id = p_event_id and type = 'event' for share;
  if not found then raise exception 'Invalid event code'; end if;
  perform 1 from private.event_codes where event_id = p_event_id
    and code_hash = sha256(convert_to(p_code, 'UTF8')) for share;
  if not found then raise exception 'Invalid event code'; end if;
  insert into public.event_check_ins(event_id, user_id) values (p_event_id, auth.uid())
    on conflict (event_id, user_id) do nothing;
  select checked_in_at into v_timestamp from public.event_check_ins where event_id = p_event_id and user_id = auth.uid();
  return v_timestamp;
end;
$$;
revoke all on function public.save_announcement(uuid,text,text,text,text,text,boolean),
  public.delete_announcement(uuid), public.check_in_to_event(uuid,text) from public, anon;
grant execute on function public.save_announcement(uuid,text,text,text,text,text,boolean),
  public.delete_announcement(uuid), public.check_in_to_event(uuid,text) to authenticated;
commit;
