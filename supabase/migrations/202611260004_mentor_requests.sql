-- Account-backed mentor queue. Safe to apply over the original mentor branch schema.
begin;

create or replace function private.valid_mentor_tags(tags text[], max_tags integer)
returns boolean
language sql immutable
set search_path = ''
as $$
  select array_ndims(tags) = 1
    and cardinality(tags) between 1 and max_tags
    and tags <@ array[
      'frontend', 'backend', 'ai-ml', 'data', 'deployment',
      'hardware', 'design', 'git', 'general'
    ]::text[]
    and cardinality(tags) = (select count(distinct tag) from unnest(tags) as tag);
$$;

create table if not exists public.mentor_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (display_name ~ '[^[:space:]]' and char_length(display_name) <= 80),
  skill_tags text[] not null check (private.valid_mentor_tags(skill_tags, 9)),
  available boolean not null default false
);

create table if not exists public.mentor_requests (
  id uuid primary key default gen_random_uuid(),
  hacker_id uuid not null references auth.users(id) on delete cascade,
  mentor_id uuid references public.mentor_profiles(user_id) on delete set null,
  topic_tags text[] not null check (private.valid_mentor_tags(topic_tags, 3)),
  description text not null check (description ~ '[^[:space:]]' and char_length(description) <= 500),
  location_kind text not null,
  location text not null,
  status text not null default 'open' check (status in ('open', 'claimed', 'resolved', 'cancelled')),
  created_at timestamptz not null default now(),
  first_claimed_at timestamptz,
  claimed_at timestamptz,
  resolved_at timestamptz,
  cancelled_at timestamptz,
  rating smallint,
  rated_at timestamptz,
  check (
    (location_kind = 'table' and location ~ '[^[:space:]]' and char_length(location) <= 40) or
    (location_kind = 'link' and char_length(location) <= 500
      and location ~ '^https://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$')
  ),
  check (mentor_id is null or claimed_at is not null),
  check (claimed_at is null or first_claimed_at is not null),
  check (status <> 'open' or claimed_at is null),
  check (status <> 'claimed' or mentor_id is not null),
  check (status <> 'resolved' or claimed_at is not null),
  check ((status = 'resolved') = (resolved_at is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null)),
  check ((rating is null) = (rated_at is null)),
  check (rating is null or (status = 'resolved' and rating between 1 and 5))
);

create unique index if not exists mentor_requests_one_active_per_hacker
  on public.mentor_requests (hacker_id) where status in ('open', 'claimed');
create index if not exists mentor_requests_open_order
  on public.mentor_requests (created_at, id) where status = 'open';
create index if not exists mentor_requests_by_hacker on public.mentor_requests (hacker_id, created_at desc);
create index if not exists mentor_requests_by_mentor on public.mentor_requests (mentor_id);

-- Release active claims before the profile is removed. Finished requests keep their timestamps.
create or replace function private.release_deleted_mentor_claims()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.mentor_requests
  set status = 'open', mentor_id = null, claimed_at = null
  where mentor_id = old.user_id and status = 'claimed';
  return old;
end;
$$;

create or replace trigger release_deleted_mentor_claims
before delete on public.mentor_profiles
for each row execute function private.release_deleted_mentor_claims();

-- These tables are accessed through scoped functions, including for reads.
alter table public.mentor_profiles enable row level security;
alter table public.mentor_requests enable row level security;
revoke all on public.mentor_profiles, public.mentor_requests from public, anon, authenticated;

create or replace function private.mentor_request_role()
returns text
language sql stable
set search_path = ''
as $$
  select case
    when raw_app_meta_data->>'role' in ('mentor', 'organizer', 'admin')
      then raw_app_meta_data->>'role'
    else 'hacker'
  end
  from auth.users where id = auth.uid();
$$;

revoke all on function private.valid_mentor_tags(text[], integer), private.mentor_request_role(),
  private.release_deleted_mentor_claims()
  from public, anon, authenticated;

create or replace function public.get_my_mentor_requests()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if private.mentor_request_role() is distinct from 'hacker' then
    raise exception 'Hacker sign-in required.' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(request order by request.created_at desc, request.id), '[]'::jsonb)
    from (
      select r.id, r.topic_tags, r.description, r.location_kind, r.location, r.status,
        r.created_at, r.claimed_at, r.resolved_at, r.cancelled_at, r.rating,
        p.display_name as mentor_name
      from public.mentor_requests r
      left join public.mentor_profiles p on p.user_id = r.mentor_id
      where r.hacker_id = auth.uid()
    ) as request
  );
end;
$$;

create or replace function public.get_mentor_queue()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if private.mentor_request_role() is distinct from 'mentor' then
    raise exception 'Mentor sign-in required.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'profile', (
      select jsonb_build_object('display_name', p.display_name, 'skill_tags', p.skill_tags, 'available', p.available)
      from public.mentor_profiles p where p.user_id = auth.uid()
    ),
    'open_requests', (
      select coalesce(jsonb_agg(request order by request.created_at, request.id), '[]'::jsonb)
      from (
        select id, topic_tags, description, created_at
        from public.mentor_requests where status = 'open'
      ) as request
    ),
    'claimed_requests', (
      select coalesce(jsonb_agg(request order by request.claimed_at, request.id), '[]'::jsonb)
      from (
        select id, topic_tags, description, location_kind, location, created_at, claimed_at
        from public.mentor_requests where status = 'claimed' and mentor_id = auth.uid()
      ) as request
    )
  );
end;
$$;

create or replace function public.get_mentor_request_summary()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  queue_summary jsonb;
  mentor_load jsonb;
begin
  if coalesce(private.mentor_request_role(), '') not in ('organizer', 'admin') then
    raise exception 'Staff sign-in required.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'open_count', count(*) filter (where status = 'open'),
    'oldest_open_seconds', floor(extract(epoch from (now() - min(created_at) filter (where status = 'open')))),
    'median_wait_seconds', round((percentile_cont(0.5) within group (
      order by extract(epoch from (first_claimed_at - created_at))
    ))::numeric)
  ) into queue_summary
  from public.mentor_requests;

  select coalesce(jsonb_agg(load order by load.display_name, load.user_id), '[]'::jsonb)
  into mentor_load
  from (
    select p.user_id, p.display_name, p.available,
      count(r.id) filter (where r.status = 'claimed') as active_count,
      count(r.id) filter (where r.status = 'resolved') as resolved_count
    from public.mentor_profiles p
    left join public.mentor_requests r on r.mentor_id = p.user_id
    group by p.user_id
  ) as load;

  return queue_summary || jsonb_build_object('mentors', mentor_load);
end;
$$;

create or replace function public.save_mentor_profile(p_name text, p_skills text[], p_available boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if private.mentor_request_role() is distinct from 'mentor' then
    raise exception 'Mentor sign-in required.' using errcode = '42501';
  end if;
  insert into public.mentor_profiles (user_id, display_name, skill_tags, available)
  values (auth.uid(), btrim(p_name), p_skills, p_available)
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    skill_tags = excluded.skill_tags,
    available = excluded.available;
end;
$$;

create or replace function public.submit_mentor_request(p_topics text[], p_description text, p_location_kind text, p_location text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  request_id uuid;
begin
  if private.mentor_request_role() is distinct from 'hacker' then
    raise exception 'Hacker sign-in required.' using errcode = '42501';
  end if;
  insert into public.mentor_requests (hacker_id, topic_tags, description, location_kind, location)
  values (auth.uid(), p_topics, btrim(p_description), p_location_kind, btrim(p_location))
  returning id into request_id;
  return request_id;
end;
$$;

create or replace function public.claim_mentor_request(p_request_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if private.mentor_request_role() is distinct from 'mentor' then
    raise exception 'Mentor sign-in required.' using errcode = '42501';
  end if;
  perform 1 from public.mentor_profiles where user_id = auth.uid() and available for share;
  if not found then
    raise exception 'Set your profile to available before claiming a request.' using errcode = '42501';
  end if;

  -- A competing update waits on the row and then rechecks status = 'open'.
  update public.mentor_requests
  set status = 'claimed', mentor_id = auth.uid(), claimed_at = now(),
    first_claimed_at = coalesce(first_claimed_at, now())
  where id = p_request_id and status = 'open';
  if not found then
    raise exception 'This request is no longer open.' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.change_mentor_request(p_request_id uuid, p_action text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_action = 'cancel' then
    if private.mentor_request_role() is distinct from 'hacker' then
      raise exception 'Hacker sign-in required.' using errcode = '42501';
    end if;
    update public.mentor_requests
    set status = 'cancelled', cancelled_at = now()
    where id = p_request_id and hacker_id = auth.uid() and status in ('open', 'claimed');
  elsif p_action in ('resolve', 'release') then
    if private.mentor_request_role() is distinct from 'mentor' then
      raise exception 'Mentor sign-in required.' using errcode = '42501';
    end if;
    update public.mentor_requests
    set status = case when p_action = 'resolve' then 'resolved' else 'open' end,
      resolved_at = case when p_action = 'resolve' then now() end,
      mentor_id = case when p_action = 'resolve' then mentor_id end,
      claimed_at = case when p_action = 'resolve' then claimed_at end
    where id = p_request_id and mentor_id = auth.uid() and status = 'claimed';
  else
    raise exception 'Invalid request action.' using errcode = '22023';
  end if;
  if not found then
    raise exception 'This request can no longer be updated.' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.rate_mentor_request(p_request_id uuid, p_rating smallint)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if private.mentor_request_role() is distinct from 'hacker' then
    raise exception 'Hacker sign-in required.' using errcode = '42501';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Choose a rating from 1 to 5.' using errcode = '22023';
  end if;
  update public.mentor_requests
  set rating = p_rating, rated_at = now()
  where id = p_request_id and hacker_id = auth.uid() and status = 'resolved' and rating is null;
  if not found then
    raise exception 'This request is unavailable for rating.' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function
  public.get_my_mentor_requests(), public.get_mentor_queue(), public.get_mentor_request_summary(),
  public.save_mentor_profile(text, text[], boolean), public.submit_mentor_request(text[], text, text, text),
  public.claim_mentor_request(uuid), public.change_mentor_request(uuid, text), public.rate_mentor_request(uuid, smallint)
  from public, anon, authenticated;
grant execute on function
  public.get_my_mentor_requests(), public.get_mentor_queue(), public.get_mentor_request_summary(),
  public.save_mentor_profile(text, text[], boolean), public.submit_mentor_request(text[], text, text, text),
  public.claim_mentor_request(uuid), public.change_mentor_request(uuid, text), public.rate_mentor_request(uuid, smallint)
  to authenticated;

notify pgrst, 'reload schema';
commit;
