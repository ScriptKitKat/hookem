-- Account-backed applications and signed-in announcement access.
begin;

drop policy if exists "Public announcements" on public.announcements;
drop policy if exists "Signed-in announcements" on public.announcements;
revoke select on public.announcements from public, anon;
grant select on public.announcements to authenticated;
create policy "Signed-in announcements" on public.announcements
  for select to authenticated using ((select auth.uid()) is not null);

create table if not exists public.event_applications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  responses jsonb not null check (jsonb_typeof(responses) = 'object'),
  resume jsonb,
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  decision text check (decision in ('accepted', 'waitlisted', 'rejected')),
  reviewer text,
  reviewed_at timestamptz,
  revision integer not null default 0,
  check ((status = 'submitted') = (submitted_at is not null)),
  check (owner_id is not null or status = 'submitted')
);

create index if not exists event_applications_submitted_idx
  on public.event_applications (submitted_at desc, id) where status = 'submitted';

create table if not exists public.event_application_resumes (
  application_id uuid primary key references public.event_applications(id) on delete cascade,
  data bytea not null check (octet_length(data) between 1 and 5242880)
);

create table if not exists public.event_application_review_history (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.event_applications(id) on delete cascade,
  previous_decision text,
  decision text not null check (decision in ('accepted', 'waitlisted', 'rejected')),
  reviewer text not null,
  reviewed_at timestamptz not null
);

alter table public.event_applications enable row level security;
alter table public.event_application_resumes enable row level security;
alter table public.event_application_review_history enable row level security;

revoke all on public.event_applications, public.event_application_resumes, public.event_application_review_history
  from public, anon, authenticated;
grant select on public.event_applications, public.event_application_resumes to service_role;

create or replace function public.save_event_application(
  p_owner uuid, p_responses jsonb, p_submit boolean, p_resume jsonb, p_resume_base64 text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  saved public.event_applications;
  resume_bytes bytea;
begin
  if p_owner is null or p_submit is null or (p_resume is null) <> (p_resume_base64 is null) then
    raise exception 'Invalid application data' using errcode = '22023';
  end if;

  if p_resume_base64 is not null then
    resume_bytes := decode(p_resume_base64, 'base64');
    if octet_length(resume_bytes) > 4194304 or substring(resume_bytes from 1 for 5) is distinct from decode('255044462d', 'hex') then
      raise exception 'Invalid PDF' using errcode = '22023';
    end if;
  end if;

  insert into public.event_applications as a (owner_id, responses, resume, status, submitted_at)
  values (p_owner, p_responses, p_resume,
    case when p_submit then 'submitted' else 'draft' end,
    case when p_submit then now() end)
  on conflict (owner_id) do update
    set responses = excluded.responses,
        resume = coalesce(excluded.resume, a.resume),
        status = excluded.status,
        submitted_at = excluded.submitted_at,
        updated_at = now()
    where a.status = 'draft'
  returning a.* into saved;

  if not found then
    raise exception 'Application is already submitted' using errcode = 'P0001';
  end if;

  if resume_bytes is not null then
    insert into public.event_application_resumes (application_id, data) values (saved.id, resume_bytes)
    on conflict (application_id) do update set data = excluded.data;
  end if;

  return to_jsonb(saved);
end;
$$;

create or replace function public.review_event_application(
  p_id uuid, p_reviewer text, p_decision text, p_revision integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  previous public.event_applications;
  saved public.event_applications;
begin
  select * into previous from public.event_applications where id = p_id and status = 'submitted' for update;
  if not found then return null; end if;
  if previous.revision <> p_revision then
    raise exception 'Application review changed' using errcode = 'P0001';
  end if;
  update public.event_applications set decision = p_decision, reviewer = p_reviewer,
    reviewed_at = now(), revision = revision + 1 where id = p_id returning * into saved;
  insert into public.event_application_review_history (application_id, previous_decision, decision, reviewer, reviewed_at)
    values (p_id, previous.decision, p_decision, p_reviewer, saved.reviewed_at);
  return to_jsonb(saved);
end;
$$;

revoke all on function public.save_event_application(uuid,jsonb,boolean,jsonb,text),
  public.review_event_application(uuid,text,text,integer) from public, anon, authenticated;
grant execute on function public.save_event_application(uuid,jsonb,boolean,jsonb,text),
  public.review_event_application(uuid,text,text,integer) to service_role;

-- Import submitted SQLite prototype records for organizer review, without granting account ownership.
create or replace function public.import_legacy_application(
  p_application jsonb, p_resume_base64 text, p_history jsonb
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  legacy_id uuid := (p_application ->> 'id')::uuid;
begin
  insert into public.event_applications (
    id, status, responses, resume, updated_at, submitted_at, decision, reviewer, reviewed_at, revision
  ) values (
    legacy_id, 'submitted', p_application -> 'responses', nullif(p_application -> 'resume', 'null'::jsonb),
    (p_application ->> 'updated_at')::timestamptz, (p_application ->> 'submitted_at')::timestamptz,
    p_application ->> 'decision', p_application ->> 'reviewer', (p_application ->> 'reviewed_at')::timestamptz,
    coalesce((p_application ->> 'revision')::integer, 0)
  ) on conflict (id) do nothing;
  if not found then return false; end if;

  if p_resume_base64 is not null then
    insert into public.event_application_resumes (application_id, data)
      values (legacy_id, decode(p_resume_base64, 'base64'));
  end if;

  insert into public.event_application_review_history (application_id, previous_decision, decision, reviewer, reviewed_at)
    select legacy_id, entry.previous_decision, entry.decision, entry.reviewer, entry.reviewed_at
    from jsonb_to_recordset(p_history) as entry(previous_decision text, decision text, reviewer text, reviewed_at timestamptz);
  return true;
end;
$$;

revoke all on function public.import_legacy_application(jsonb,text,jsonb) from public, anon, authenticated;
grant execute on function public.import_legacy_application(jsonb,text,jsonb) to service_role;

notify pgrst, 'reload schema';
commit;
