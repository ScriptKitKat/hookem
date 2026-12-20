import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { canManageAnnouncements, parseAnnouncementInput } from '../lib/announcements.ts'

test('announcement input validates event fields and untrusted roles', () => {
  for (const role of [undefined, null, 'member', 'ADMIN', {}, ['admin']]) assert.equal(canManageAnnouncements(role), false)
  assert.equal(canManageAnnouncements('organizer'), true)
  assert.equal(canManageAnnouncements('admin'), true)
  const form = new FormData()
  form.set('type', 'event')
  form.set('title', ' Welcome ')
  form.set('body', 'Details')
  assert.throws(() => parseAnnouncementInput(form), /time and location/)
  form.set('when', 'Friday at 6pm CT')
  form.set('location', 'Austin')
  assert.equal(parseAnnouncementInput(form).title, 'Welcome')
  form.set('id', 'not-a-uuid')
  assert.throws(() => parseAnnouncementInput(form), /Invalid announcement ID/)
})

test('PostgreSQL enforces roles, QR validation and account-owned check-ins', async (t) => {
  const db = new PGlite()
  const organizer = '00000000-0000-4000-8000-000000000001'
  const member = '00000000-0000-4000-8000-000000000002'
  const other = '00000000-0000-4000-8000-000000000003'
  const admin = '00000000-0000-4000-8000-000000000004'
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    insert into auth.users(id, raw_app_meta_data) values
      ('${organizer}', '{"role":"organizer"}'), ('${member}', '{}'), ('${other}', '{}'), ('${admin}', '{"role":"admin"}');
    update auth.users set raw_user_meta_data = '{"role":"admin"}' where id = '${member}';
  `)
  await db.exec(await readFile(new URL('../supabase/migrations/202611170001_announcements.sql', import.meta.url), 'utf8'))
  async function as(role, user = '') {
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user])
    await db.exec(`set role ${role}`)
  }
  async function save(id = null, type = 'event', rotate = false) {
    const result = await db.query('select public.save_announcement($1,$2,$3,$4,$5,$6,$7) as value', [id, type, 'Title', 'Body', 'Friday', 'Austin', rotate])
    return result.rows[0].value
  }
  async function checkIn(id, code) {
    const result = await db.query('select public.check_in_to_event($1,$2) as value', [id, code])
    return result.rows[0].value
  }
  let event
  await t.test('organizer creates event and only receives newly generated code', async () => {
    await as('authenticated', organizer)
    event = await save()
    assert.ok(event.code.length > 60)
    assert.equal((await save(event.id)).code, null)
    assert.equal((await db.query('select * from public.announcements')).rows[0].code, undefined)
    await assert.rejects(db.query('select * from private.event_codes'), /permission denied/)
    await assert.rejects(db.query("insert into public.announcements(type,title,body) values ('update','X','Y')"), /permission denied/)
  })
  await t.test('public reads feed but cannot read check-ins or call write functions', async () => {
    await as('anon')
    assert.equal((await db.query('select * from public.announcements')).rows.length, 1)
    await assert.rejects(db.query('select * from public.event_check_ins'), /permission denied/)
    await assert.rejects(checkIn(event.id, event.code), /permission denied/)
    await assert.rejects(save(), /permission denied/)
  })
  await t.test('member cannot elevate role using user metadata or modify announcements', async () => {
    await as('authenticated', member)
    await assert.rejects(save(), /Permission denied/)
    await assert.rejects(db.query('select public.delete_announcement($1)', [event.id]), /Permission denied/)
    await assert.rejects(db.query("update public.announcements set title='Forged'"), /permission denied/)
  })
  await t.test('wrong codes fail; repeat check-ins preserve the original timestamp', async () => {
    await assert.rejects(checkIn(event.id, 'DEMO'), /Invalid event code/)
    const timestamp = await checkIn(event.id, event.code)
    assert.deepEqual(await checkIn(event.id, event.code), timestamp)
    assert.equal((await db.query('select * from public.event_check_ins')).rows.length, 1)
    await assert.rejects(db.query('insert into public.event_check_ins(event_id,user_id) values ($1,$2)', [event.id, other]), /permission denied/)
  })
  await t.test('another account sees only its own check-ins', async () => {
    await as('authenticated', other)
    assert.equal((await db.query('select * from public.event_check_ins')).rows.length, 0)
    await checkIn(event.id, event.code)
    const rows = (await db.query('select * from public.event_check_ins')).rows
    assert.equal(rows.length, 1)
    assert.equal(rows[0].user_id, other)
  })
  await t.test('admin rotates QR; old codes fail and existing attendance survives', async () => {
    await as('authenticated', admin)
    const rotated = await save(event.id, 'event', true)
    assert.notEqual(rotated.code, event.code)
    await assert.rejects(save(event.id, 'update'), /must remain an event/)
    await as('authenticated', member)
    await assert.rejects(checkIn(event.id, event.code), /Invalid event code/)
    await checkIn(event.id, rotated.code)
    assert.equal((await db.query('select * from public.event_check_ins')).rows.length, 1)
  })
  await t.test('updates have no code and cannot be checked into', async () => {
    await as('authenticated', organizer)
    const update = await save(null, 'update')
    assert.equal(update.code, null)
    await as('authenticated', member)
    await assert.rejects(checkIn(update.id, event.code), /Invalid event code/)
  })
  await t.test('removing a role immediately revokes write access', async () => {
    await as('postgres')
    await db.query("update auth.users set raw_app_meta_data='{}' where id=$1", [organizer])
    await as('authenticated', organizer)
    await assert.rejects(save(), /Permission denied/)
  })
  await t.test('deletion cascades attendance and invalidates the event', async () => {
    await as('authenticated', admin)
    await db.query('select public.delete_announcement($1)', [event.id])
    await as('authenticated', member)
    assert.equal((await db.query('select * from public.event_check_ins')).rows.length, 0)
    await assert.rejects(checkIn(event.id, event.code), /Invalid event code/)
  })
  await db.close()
})
