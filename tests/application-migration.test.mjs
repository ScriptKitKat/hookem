import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'

test('applications, résumés, and private announcements on the installed hackathon schema', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    grant usage on schema auth to authenticated;
    create table announcements (id uuid primary key, title text);
    alter table announcements enable row level security;
    grant select on announcements to anon, authenticated;
    create policy "Public announcements" on announcements for select to anon, authenticated using (true);
    insert into announcements values (gen_random_uuid(), 'Schedule');
  `)
  const sql = await readFile(new URL('../supabase/migrations/202612170001_applications_and_private_announcements.sql', import.meta.url), 'utf8')
  await db.exec(sql)
  await db.exec(sql)

  const owner = '00000000-0000-4000-8000-000000000001'
  await db.query('insert into auth.users values ($1)', [owner])
  await db.exec('set role anon')
  await assert.rejects(db.query('select * from announcements'), { code: '42501' })
  await db.exec('reset role; set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [owner])
  assert.equal((await db.query('select title from announcements')).rows[0].title, 'Schedule')
  await assert.rejects(db.query('select * from event_applications'), { code: '42501' })
  await assert.rejects(db.query('select * from event_application_resumes'), { code: '42501' })
  await assert.rejects(db.query('select save_event_application($1, $2, $3, $4, $5)', [owner, '{}', true, null, null]), { code: '42501' })

  await db.exec('reset role; set role service_role')
  const original = { firstName: 'Ada', email: 'ada@example.edu' }
  const save = async (submit, resume = null, bytes = null, responses = original) => (await db.query(
    'select save_event_application($1, $2, $3, $4, $5) as value', [owner, JSON.stringify(responses), submit, resume, bytes],
  )).rows[0].value
  const pdf = Buffer.from('%PDF-1.7')
  const draft = await save(false, JSON.stringify({ name: 'resume.pdf' }), pdf.toString('base64'))
  assert.deepEqual(draft.responses, original)
  const updated = { ...original, personalEmail: 'ada@example.com' }
  const submitted = await save(true, null, null, updated)
  assert.deepEqual(submitted.responses, updated)
  await assert.rejects(save(true), { code: 'P0001' })
  assert.equal(submitted.id, draft.id)
  assert.equal(submitted.resume.name, 'resume.pdf')
  const [{ data }] = (await db.query('select data from event_application_resumes where application_id = $1', [draft.id])).rows
  assert.deepEqual(Buffer.from(typeof data === 'string' ? data.slice(2) : data, typeof data === 'string' ? 'hex' : undefined), pdf)
  await assert.rejects(save(false), { code: 'P0001' })
  const review = revision => db.query('select review_event_application($1, $2, $3, $4) as value', [draft.id, 'organizer', 'accepted', revision])
  assert.equal((await review(0)).rows[0].value.revision, 1)
  await assert.rejects(review(0), { code: 'P0001' })
})
