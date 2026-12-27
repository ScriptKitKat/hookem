import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { mentorPageForRole, mentorTeamLink, mentorTopics } from '../lib/mentor-requests.ts'

const users = {
  hacker: '00000000-0000-4000-8000-000000000001',
  otherHacker: '00000000-0000-4000-8000-000000000002',
  firstMentor: '00000000-0000-4000-8000-000000000003',
  secondMentor: '00000000-0000-4000-8000-000000000004',
  organizer: '00000000-0000-4000-8000-000000000005',
  admin: '00000000-0000-4000-8000-000000000006',
}

async function setupAuth(db) {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text,
      raw_app_meta_data jsonb default '{}',
      raw_user_meta_data jsonb default '{}'
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb; $$;
    grant usage on schema auth to anon, authenticated;
  `)
  for (const [id, role] of [
    [users.hacker, null],
    [users.otherHacker, null],
    [users.firstMentor, 'mentor'],
    [users.secondMentor, 'mentor'],
    [users.organizer, 'organizer'],
    [users.admin, 'admin'],
  ]) {
    await db.query('insert into auth.users(id, raw_app_meta_data) values ($1, $2::jsonb)', [
      id, JSON.stringify(role ? { role } : {}),
    ])
  }
  await db.query("update auth.users set raw_user_meta_data = '{\"role\":\"mentor\"}' where id = $1", [users.hacker])
}

async function asUser(db, id) {
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? ''])
  await db.exec(id ? 'set role authenticated' : 'set role anon')
}

async function rpc(db, name, args = []) {
  const params = args.map((_, index) => `$${index + 1}`).join(', ')
  const { rows } = await db.query(`select public.${name}(${params}) as result`, args)
  return rows[0].result
}

function readSql(path) {
  return readFile(new URL(`../supabase/${path}`, import.meta.url), 'utf8')
}

test('mentor links route by staff role and accept HTTPS team URLs', () => {
  assert.equal(mentorPageForRole(undefined), '/mentor-request')
  assert.equal(mentorPageForRole('member'), '/mentor-request')
  assert.equal(mentorPageForRole('mentor'), '/mentor')
  assert.equal(mentorPageForRole('organizer'), '/mentor/summary')
  assert.equal(mentorPageForRole('admin'), '/mentor/summary')
  assert.equal(mentorTeamLink('https://example.com/team/1'), 'https://example.com/team/1')
  for (const value of ['javascript:alert(1)', 'http://example.com', '//example.com', 'https://', 'https://name:pass@example.com']) {
    assert.equal(mentorTeamLink(value), null)
  }
})

test('the develop-current upgrade enforces the request lifecycle using Supabase Auth roles', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  await setupAuth(db)
  const migrations = [
    '202611170001_announcements.sql',
    '202611250001_legacy_upgrade.sql',
    '202611260001_stations.sql',
    '202611260002_station_admin.sql',
    '202611260003_station_tools.sql',
    '202611260004_mentor_requests.sql',
  ]
  for (const migration of migrations) await db.exec(await readSql('migrations/' + migration))

  const submit = (topics, description, kind, location) =>
    rpc(db, 'submit_mentor_request', [topics, description, kind, location])
  const claim = (id) => rpc(db, 'claim_mentor_request', [id])
  const change = (id, action) => rpc(db, 'change_mentor_request', [id, action])
  const rate = (id, score) => rpc(db, 'rate_mentor_request', [id, score])
  let first
  let second

  await t.test('one hacker badge works at arrival and lunch alongside mentor requests', async () => {
    await asUser(db, users.hacker)
    const pass = await rpc(db, 'get_my_qr_pass')
    await asUser(db, users.organizer)
    const arrival = await rpc(db, 'save_station', [null, 'arrival', 'Arrival', '2027-02-27T08:00', '2027-02-27T10:00'])
    const meal = await rpc(db, 'save_station', [null, 'meal', 'Lunch', '2027-02-27T12:00', '2027-02-27T14:00'])
    const arrivalScan = await rpc(db, 'record_station_check_in', [arrival, pass])
    const mealScan = await rpc(db, 'record_station_check_in', [meal, pass])
    assert.equal(arrivalScan.stationType, 'arrival')
    assert.equal(mealScan.stationType, 'meal')
    assert.equal(arrivalScan.userId, users.hacker)
    assert.equal(mealScan.userId, users.hacker)
    assert.equal(mealScan.alreadyCheckedIn, false)
    assert.deepEqual(await rpc(db, 'record_station_check_in', [meal, pass]), { ...mealScan, alreadyCheckedIn: true })
    await asUser(db, users.hacker)
    assert.deepEqual(await rpc(db, 'get_my_mentor_requests'), [])
  })

  await t.test('only authorized users can use each view and direct table access is blocked', async () => {
    await asUser(db)
    await assert.rejects(rpc(db, 'get_my_mentor_requests'), { code: '42501' })
    await assert.rejects(rpc(db, 'get_mentor_queue'), { code: '42501' })
    await asUser(db, users.hacker)
    await assert.rejects(db.query('select * from public.mentor_requests'), { code: '42501' })
    await assert.rejects(db.query("insert into public.mentor_profiles (user_id, display_name, skill_tags) values ($1, 'Invalid', '{git}')", [users.hacker]), { code: '42501' })
    await assert.rejects(rpc(db, 'get_mentor_queue'), { code: '42501' })
    await assert.rejects(rpc(db, 'get_mentor_request_summary'), { code: '42501' })
    assert.deepEqual(await rpc(db, 'get_my_mentor_requests'), [])
  })

  await t.test('one active request per hacker and valid topics and locations', async () => {
    await assert.rejects(submit(['git', 'git'], 'Help with Git', 'table', 'B12'), { code: '23514' })
    await assert.rejects(submit([['git']], 'Help with Git', 'table', 'B12'), { code: '23514' })
    await assert.rejects(submit(['invalid'], 'Help with Git', 'table', 'B12'), { code: '23514' })
    await assert.rejects(submit(['git'], '\n\t', 'table', 'B12'), { code: '23514' })
    await assert.rejects(submit(['git'], 'Help with Git', 'link', 'javascript:alert(1)'), { code: '23514' })
    first = await submit(['git'], 'Help with Git', 'table', 'B12')
    await assert.rejects(submit(['design'], 'Second request', 'table', 'B12'), { code: '23505' })
    await assert.rejects(rate(first, 5), { code: 'P0001' })

    await asUser(db, users.otherHacker)
    assert.deepEqual(await rpc(db, 'get_my_mentor_requests'), [])
    await assert.rejects(change(first, 'cancel'), { code: 'P0001' })
    second = await submit(['design'], 'Feedback on the interface', 'link', 'https://example.com/team/2')
    assert.deepEqual((await rpc(db, 'get_my_mentor_requests')).map(({ id }) => id), [second])

    await db.exec('reset role')
    await db.query("update public.mentor_requests set created_at = now() - interval '5 minutes' where id = $1", [first])
  })

  await t.test('the live queue is oldest first, redacts location, and requires availability to claim', async () => {
    await asUser(db, users.firstMentor)
    await assert.rejects(submit(['git'], 'Mentor request', 'table', 'B12'), { code: '42501' })
    await rpc(db, 'save_mentor_profile', ['Alex', mentorTopics.map(({ value }) => value), false])
    let queue = await rpc(db, 'get_mentor_queue')
    assert.equal(queue.profile.available, false)
    assert.equal(queue.profile.skill_tags.length, mentorTopics.length)
    assert.deepEqual(queue.open_requests.map(({ id }) => id), [first, second])
    assert.ok(queue.open_requests.every((request) => !('location' in request) && !('hacker_id' in request)))
    await assert.rejects(claim(first), { code: '42501' })
    await rpc(db, 'save_mentor_profile', ['Alex', ['git'], true])
    queue = await rpc(db, 'get_mentor_queue')
    assert.deepEqual(queue.profile, { display_name: 'Alex', skill_tags: ['git'], available: true })
  })

  await t.test('the first claim wins and other mentors cannot see or resolve it', async () => {
    await claim(first)
    const firstQueue = await rpc(db, 'get_mentor_queue')
    assert.deepEqual(firstQueue.claimed_requests.map(({ id, location }) => [id, location]), [[first, 'B12']])
    assert.ok(firstQueue.claimed_requests[0].claimed_at)

    await asUser(db, users.secondMentor)
    await rpc(db, 'save_mentor_profile', ['River', ['git', 'design'], true])
    await assert.rejects(claim(first), { code: 'P0001' })
    await assert.rejects(change(first, 'resolve'), { code: 'P0001' })
    const secondQueue = await rpc(db, 'get_mentor_queue')
    assert.deepEqual(secondQueue.claimed_requests, [])
    assert.deepEqual(secondQueue.open_requests.map(({ id }) => id), [second])

    await asUser(db, users.hacker)
    const [ownRequest] = await rpc(db, 'get_my_mentor_requests')
    assert.equal(ownRequest.mentor_name, 'Alex')
    assert.equal(ownRequest.status, 'claimed')
    await assert.rejects(submit(['git'], 'Another request', 'table', 'B12'), { code: '23505' })
  })

  await t.test('a released request returns to the queue and can be resolved and rated once', async () => {
    await asUser(db, users.firstMentor)
    await change(first, 'release')
    await asUser(db, users.hacker)
    const [released] = await rpc(db, 'get_my_mentor_requests')
    assert.equal(released.status, 'open')
    assert.equal(released.claimed_at, null)
    assert.equal(released.mentor_name, null)

    await asUser(db, users.secondMentor)
    await claim(first)
    await change(first, 'resolve')
    await asUser(db, users.otherHacker)
    await assert.rejects(rate(first, 5), { code: 'P0001' })
    await asUser(db, users.hacker)
    await assert.rejects(rate(first, 6), { code: '22023' })
    await rate(first, 5)
    await assert.rejects(rate(first, 1), { code: 'P0001' })
    const [resolved] = await rpc(db, 'get_my_mentor_requests')
    assert.equal(resolved.status, 'resolved')
    assert.equal(resolved.rating, 5)
    assert.equal(resolved.mentor_name, 'River')
    assert.ok(resolved.resolved_at)
    await submit(['general'], 'A follow-up question', 'table', 'B12')
  })

  await t.test('staff see wait times and workload and hackers can cancel a claimed request', async () => {
    await asUser(db, users.firstMentor)
    await claim(second)
    await asUser(db, users.organizer)
    const summary = await rpc(db, 'get_mentor_request_summary')
    assert.equal(summary.open_count, 1)
    assert.ok(summary.oldest_open_seconds >= 0)
    assert.ok(summary.median_wait_seconds >= 0)
    assert.deepEqual(summary.mentors.map(({ display_name, active_count, resolved_count }) =>
      [display_name, active_count, resolved_count]), [['Alex', 1, 0], ['River', 0, 1]])
    await asUser(db, users.admin)
    assert.equal((await rpc(db, 'get_mentor_request_summary')).open_count, 1)
    await assert.rejects(rpc(db, 'get_mentor_queue'), { code: '42501' })

    await asUser(db, users.otherHacker)
    await change(second, 'cancel')
    const [cancelled] = await rpc(db, 'get_my_mentor_requests')
    assert.equal(cancelled.status, 'cancelled')
    assert.ok(cancelled.claimed_at)
    assert.ok(cancelled.cancelled_at)
    await asUser(db, users.firstMentor)
    assert.deepEqual((await rpc(db, 'get_mentor_queue')).claimed_requests, [])
    await assert.rejects(change(second, 'resolve'), { code: 'P0001' })
  })

  await t.test('removing the trusted mentor role immediately blocks access', async () => {
    await db.exec('reset role')
    await db.query("update auth.users set raw_app_meta_data = '{}' where id = $1", [users.firstMentor])
    await asUser(db, users.firstMentor)
    await assert.rejects(rpc(db, 'get_mentor_queue'), { code: '42501' })
    await assert.rejects(rpc(db, 'save_mentor_profile', ['Alex', ['git'], true]), { code: '42501' })
  })

  await t.test('removing a mentor reopens assigned requests and preserves completed ones', async () => {
    await asUser(db, users.hacker)
    const [followUp] = await rpc(db, 'get_my_mentor_requests')
    await asUser(db, users.secondMentor)
    await claim(followUp.id)
    await db.exec('reset role')
    await db.query('delete from auth.users where id = $1', [users.secondMentor])

    await asUser(db, users.hacker)
    const [reopened, resolved] = await rpc(db, 'get_my_mentor_requests')
    assert.equal(reopened.status, 'open')
    assert.equal(reopened.claimed_at, null)
    assert.equal(resolved.status, 'resolved')
    assert.ok(resolved.claimed_at)
    assert.equal(resolved.rating, 5)
  })
})

test('a fresh Supabase schema includes the mentor feature', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  await setupAuth(db)
  await db.exec(await readSql('schema.sql'))
  await asUser(db, users.hacker)
  const id = await rpc(db, 'submit_mentor_request', [['general'], 'Fresh setup', 'table', 'A4'])
  assert.deepEqual((await rpc(db, 'get_my_mentor_requests')).map((request) => request.id), [id])
})
