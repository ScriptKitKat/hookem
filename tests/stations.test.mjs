import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import {
  austinDateTime, buildCsv, csvCell, engagementCount, formatDayTime, formatStationWindow, groupStations, groupStationsByDay,
  isStaffRole, isStationType, isUuid, scanResultMessage, slugify, sortStations, toAustinInput, validateStationForm,
} from '../lib/stations.ts'

test('roles, ids and station types are validated', () => {
  for (const role of [undefined, null, 'member', 'ADMIN', {}, ['admin']]) assert.equal(isStaffRole(role), false)
  assert.equal(isStaffRole('organizer'), true)
  assert.equal(isStaffRole('admin'), true)
  assert.equal(isStationType('meal'), true)
  assert.equal(isStationType('lunch'), false)
  assert.equal(isUuid('00000000-0000-4000-8000-000000000001'), true)
  assert.equal(isUuid('not-a-uuid'), false)
})

test('stations are grouped and sorted by start time, then name', () => {
  const station = (id, type, name, startsAt) => ({ id, type, name, startsAt, endsAt: startsAt })
  const list = [
    station('4', 'session', 'Workshop B', '2026-12-05T20:00:00Z'),
    station('2', 'meal', 'Dinner', '2026-12-06T00:00:00Z'),
    station('3', 'session', 'Workshop A', '2026-12-05T20:00:00Z'),
    station('1', 'arrival', 'Arrival', '2026-12-05T14:00:00Z'),
    station('5', 'meal', 'Lunch', '2026-12-05T18:00:00Z'),
  ]
  assert.deepEqual(sortStations(list).map((s) => s.id), ['1', '5', '3', '4', '2'])
  assert.deepEqual(groupStations(list).map((g) => g.type), ['arrival', 'meal', 'session'])
  assert.deepEqual(groupStations(list.filter((s) => s.type === 'meal')).map((g) => g.type), ['meal'])
  assert.deepEqual(groupStations(list).find((g) => g.type === 'meal').items.map((s) => s.name), ['Lunch', 'Dinner'])
})

test('the organizer list is grouped by Austin day, then start time', () => {
  const station = (id, type, name, startsAt) => ({ id, type, name, startsAt, endsAt: startsAt })
  const list = [
    station('sun-lunch', 'meal', 'Sunday lunch', '2027-02-28T18:00:00Z'),
    station('sat-late', 'session', 'Late night hack', '2027-02-28T03:30:00Z'), // Sat 9:30 PM in Austin, already Sunday in UTC
    station('sat-lunch', 'meal', 'Saturday lunch', '2027-02-27T18:00:00Z'),
    station('sat-arrival', 'arrival', 'Arrival', '2027-02-27T14:00:00Z'),
    station('sun-breakfast', 'meal', 'Sunday breakfast', '2027-02-28T14:00:00Z'),
  ]
  const days = groupStationsByDay(list)
  assert.deepEqual(days.map((d) => d.label), ['Saturday, Feb 27', 'Sunday, Feb 28'])
  assert.deepEqual(days[0].items.map((s) => s.id), ['sat-arrival', 'sat-lunch', 'sat-late'])
  assert.deepEqual(days[1].items.map((s) => s.id), ['sun-breakfast', 'sun-lunch'])
  assert.deepEqual(groupStationsByDay([]), [])
})

test('CSV cells are quoted, and cells that could run as formulas are neutralized', () => {
  assert.equal(csvCell('Ada, Lovelace'), '"Ada, Lovelace"')
  assert.equal(csvCell('say "hi"'), '"say ""hi"""')
  assert.equal(csvCell('plain'), 'plain')
  assert.equal(csvCell(null), '')
  for (const bad of ['=1+1', '+1', '-1', '@sum', '\tx']) assert.match(csvCell(bad), /^"?'/, bad)
  assert.equal(buildCsv([['a', 'b'], ['x,y', 'z']]), '\uFEFFa,b\r\n"x,y",z\r\n')
})

test('Austin times for forms, the log and CSV files', () => {
  assert.equal(austinDateTime('2027-02-27T18:04:09Z'), '2027-02-27 12:04:09')
  assert.equal(austinDateTime('2027-02-28T06:00:00Z'), '2027-02-28 00:00:00')
  assert.equal(toAustinInput('2027-02-27T18:00:00Z'), '2027-02-27T12:00')
  assert.equal(formatDayTime('2027-02-27T18:04:00Z'), 'Sat, Feb 27, 12:04 PM')
  assert.equal(slugify('Saturday Lunch!'), 'saturday-lunch')
  assert.equal(slugify('???'), 'station')
})

test('the station form is validated', () => {
  const ok = { type: 'meal', name: ' Lunch ', startsLocal: '2027-02-27T12:00', endsLocal: '2027-02-27T14:00' }
  assert.equal(validateStationForm(ok), null)
  assert.match(validateStationForm({ ...ok, type: 'lunch' }), /type/)
  assert.match(validateStationForm({ ...ok, name: '   ' }), /name/)
  assert.match(validateStationForm({ ...ok, name: 'x'.repeat(121) }), /name/)
  assert.match(validateStationForm({ ...ok, startsLocal: '' }), /start and an end/)
  assert.match(validateStationForm({ ...ok, endsLocal: '2027-02-27T11:00' }), /end after/)
})

test('engagement counts only sessions the attendee was scanned at', () => {
  const stations = [
    { id: 'a', type: 'arrival', name: 'Arrival', startsAt: '', endsAt: '' },
    { id: 'm', type: 'meal', name: 'Lunch', startsAt: '', endsAt: '' },
    { id: 's1', type: 'session', name: 'One', startsAt: '', endsAt: '' },
    { id: 's2', type: 'session', name: 'Two', startsAt: '', endsAt: '' },
  ]
  assert.equal(engagementCount(stations, new Set(['a', 'm', 's1'])), 1)
  assert.equal(engagementCount(stations, new Set()), 0)
})

test('station windows are shown in Austin time, across midnight too', () => {
  assert.match(formatStationWindow('2026-12-05T18:00:00Z', '2026-12-05T20:00:00Z'), /^Sat, Dec 5, 12:00 PM to 2:00 PM$/)
  assert.match(formatStationWindow('2026-12-06T05:00:00Z', '2026-12-06T07:00:00Z'), /Sat, Dec 5, 11:00 PM to Sun, Dec 6, 1:00 AM/)
})

test('scan results name the attendee and say what to do', () => {
  const base = { userId: 'u', displayName: 'Ada Lovelace', stationName: 'Saturday lunch', checkedInAt: '2026-12-05T18:04:00Z' }
  const fresh = scanResultMessage({ ...base, stationType: 'meal', alreadyCheckedIn: false })
  assert.equal(fresh.title, 'Ada Lovelace')
  assert.equal(fresh.tone, 'success')
  assert.match(fresh.message, /OK to serve/)
  const repeat = scanResultMessage({ ...base, stationType: 'meal', alreadyCheckedIn: true })
  assert.equal(repeat.tone, 'repeat')
  assert.match(repeat.message, /Already ate\. First scanned at 12:04 PM/)
  assert.match(scanResultMessage({ ...base, stationType: 'arrival', alreadyCheckedIn: true }).message, /Already checked in/)
  assert.match(scanResultMessage({ ...base, stationType: 'session', alreadyCheckedIn: true }).message, /Already counted/)
})

test('PostgreSQL enforces station roles, duplicate scans and attendee privacy', async (t) => {
  const db = new PGlite()
  const organizer = '00000000-0000-4000-8000-000000000001'
  const hacker = '00000000-0000-4000-8000-000000000002'
  const other = '00000000-0000-4000-8000-000000000003'
  await db.exec(`
    create role anon; create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, email text, raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
    grant usage on schema auth to anon, authenticated;
    insert into auth.users(id, email, raw_app_meta_data, raw_user_meta_data) values
      ('${organizer}', 'staff@example.com', '{"role":"organizer"}', '{}'),
      ('${hacker}', 'ada@example.com', '{}', '{"full_name":"Ada Lovelace"}'),
      ('${other}', 'grace@example.com', '{}', '{}');
  `)
  await db.exec(await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'))

  async function as(role, user = '') {
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user])
    await db.exec(`set role ${role}`)
  }
  async function pass(user) {
    await as('authenticated', user)
    return (await db.query('select public.get_my_qr_pass() as value')).rows[0].value
  }
  async function scan(station, code) {
    return (await db.query('select public.record_station_check_in($1,$2) as value', [station, code])).rows[0].value
  }

  await as('postgres')
  const lunch = (await db.query("insert into public.stations(type,name,starts_at,ends_at) values ('meal','Saturday lunch','2026-12-05 12:00-06','2026-12-05 14:00-06') returning id")).rows[0].id
  const workshop = (await db.query("insert into public.stations(type,name,starts_at,ends_at) values ('session','Intro workshop','2026-12-05 15:00-06','2026-12-05 16:00-06') returning id")).rows[0].id
  const hackerPass = await pass(hacker)
  const otherPass = await pass(other)

  await t.test('a station must end after it starts', async () => {
    await as('postgres')
    await assert.rejects(db.query("insert into public.stations(type,name,starts_at,ends_at) values ('meal','Bad','2026-12-05 14:00-06','2026-12-05 12:00-06')"))
  })
  await t.test('organizers record a scan, and a repeat reports already checked in', async () => {
    await as('authenticated', organizer)
    const first = await scan(lunch, hackerPass)
    assert.equal(first.alreadyCheckedIn, false)
    assert.equal(first.displayName, 'Ada Lovelace')
    assert.equal(first.stationType, 'meal')
    const again = await scan(lunch, hackerPass)
    assert.equal(again.alreadyCheckedIn, true)
    assert.equal(again.checkedInAt, first.checkedInAt)
    await as('postgres')
    assert.equal((await db.query('select * from public.station_check_ins where station_id=$1', [lunch])).rows.length, 1)
  })
  await t.test('the same hacker can be scanned at a different station', async () => {
    await as('authenticated', organizer)
    assert.equal((await scan(workshop, hackerPass)).alreadyCheckedIn, false)
  })
  await t.test('hackers and anonymous users cannot scan', async () => {
    await as('authenticated', hacker)
    await assert.rejects(scan(lunch, otherPass), /Permission denied/)
    await as('anon')
    await assert.rejects(scan(lunch, otherPass), /permission denied/)
  })
  await t.test('invalid badges and unknown stations are rejected', async () => {
    await as('authenticated', organizer)
    await assert.rejects(scan(lunch, 'hookem:user:v1:' + '0'.repeat(64)), /Invalid user QR/)
    await assert.rejects(scan(lunch, 'garbage'), /Invalid user QR/)
    await assert.rejects(scan('00000000-0000-4000-8000-0000000000ff', hackerPass), /Station not found/)
  })
  await t.test('nobody can write check-ins or stations directly', async () => {
    await as('authenticated', hacker)
    await assert.rejects(db.query('insert into public.station_check_ins(station_id,user_id) values ($1,$2)', [lunch, hacker]), /permission denied/)
    await assert.rejects(db.query("insert into public.stations(type,name,starts_at,ends_at) values ('meal','X',now(),now()+interval '1 hour')"), /permission denied/)
    await as('authenticated', organizer)
    await assert.rejects(db.query('insert into public.station_check_ins(station_id,user_id) values ($1,$2)', [lunch, other]), /permission denied/)
  })
  await t.test('attendees see the schedule and only their own check-ins', async () => {
    await as('authenticated', hacker)
    assert.equal((await db.query('select * from public.stations')).rows.length, 2)
    assert.equal((await db.query('select * from public.station_check_ins')).rows.length, 2)
    await as('authenticated', other)
    assert.equal((await db.query('select * from public.station_check_ins')).rows.length, 0)
    await as('anon')
    await assert.rejects(db.query('select * from public.stations'), /permission denied/)
  })
  await t.test('totals are for organizers only and count each station', async () => {
    await as('authenticated', hacker)
    await assert.rejects(db.query('select * from public.station_totals()'), /Permission denied/)
    await as('authenticated', organizer)
    const rows = (await db.query('select * from public.station_totals()')).rows
    assert.deepEqual(rows.map((r) => [r.station_name, Number(r.total)]), [['Saturday lunch', 1], ['Intro workshop', 1]])
    await scan(lunch, otherPass)
    assert.equal(Number((await db.query('select * from public.station_totals()')).rows[0].total), 2)
  })
  await t.test('organizers see who is checked in, and can unmark by mistake', async () => {
    await as('authenticated', organizer)
    const list = (await db.query('select * from public.station_attendees($1)', [lunch])).rows
    assert.deepEqual(list.map((r) => r.attendee_name).sort(), ['Ada Lovelace', 'grace@example.com'])
    assert.ok(list.every((r) => r.scanned_by_name === 'staff@example.com'))
    assert.equal((await db.query('select public.remove_station_check_in($1,$2) as value', [lunch, hacker])).rows[0].value, true)
    assert.equal((await db.query('select public.remove_station_check_in($1,$2) as value', [lunch, hacker])).rows[0].value, false)
    // the hacker's own list no longer shows lunch, but the workshop scan is untouched
    await as('authenticated', hacker)
    const mine = (await db.query('select station_id from public.station_check_ins')).rows.map((r) => r.station_id)
    assert.deepEqual(mine, [workshop])
    // unmarking frees the hacker to be scanned again
    await as('authenticated', organizer)
    assert.equal((await scan(lunch, hackerPass)).alreadyCheckedIn, false)
    assert.equal((await db.query('select * from public.station_attendees($1)', [lunch])).rows.length, 2)
  })
  await t.test('hackers and anonymous users cannot list or unmark check-ins', async () => {
    await as('authenticated', hacker)
    await assert.rejects(db.query('select * from public.station_attendees($1)', [lunch]), /Permission denied/)
    await assert.rejects(db.query('select public.remove_station_check_in($1,$2)', [lunch, other]), /Permission denied/)
    await as('anon')
    await assert.rejects(db.query('select * from public.station_attendees($1)', [lunch]), /permission denied/)
    await assert.rejects(db.query('select public.remove_station_check_in($1,$2)', [lunch, other]), /permission denied/)
    await as('postgres')
    assert.equal((await db.query('select * from public.station_check_ins where station_id=$1', [lunch])).rows.length, 2)
  })
  await t.test('unmarking writes an audit row that only organizers can read', async () => {
    await as('authenticated', organizer)
    const before = (await db.query('select * from public.station_unmark_log()')).rows.length
    assert.equal((await db.query('select public.remove_station_check_in($1,$2) as value', [lunch, hacker])).rows[0].value, true)
    assert.equal((await db.query('select public.remove_station_check_in($1,$2) as value', [lunch, hacker])).rows[0].value, false)
    const log = (await db.query('select * from public.station_unmark_log()')).rows
    assert.equal(log.length, before + 1) // the repeat did nothing
    assert.equal(log[0].log_station_name, 'Saturday lunch')
    assert.equal(log[0].log_user_name, 'Ada Lovelace')
    assert.equal(log[0].log_removed_by, 'staff@example.com')
    assert.ok(log[0].log_scanned_at)
    await assert.rejects(db.query("insert into public.station_check_in_removals(station_name,user_name,original_checked_in_at) values ('x','y',now())"), /permission denied/)
    await as('authenticated', hacker)
    assert.equal((await db.query('select * from public.station_check_in_removals')).rows.length, 0)
    await assert.rejects(db.query('select * from public.station_unmark_log()'), /Permission denied/)
    await as('anon')
    await assert.rejects(db.query('select * from public.station_unmark_log()'), /permission denied/)
    await as('authenticated', organizer)
    assert.equal((await scan(lunch, hackerPass)).alreadyCheckedIn, false) // put the scan back for later tests
  })
  await t.test('organizers add and edit stations, with times in Austin local time', async () => {
    await as('authenticated', organizer)
    const id = (await db.query("select public.save_station(null, 'session', 'Late workshop', '2027-02-27T22:00', '2027-02-28T00:30') as value")).rows[0].value
    const times = async (stationId) => {
      await as('postgres')
      return (await db.query("select type, name, to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI') as s, to_char(ends_at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI') as e from public.stations where id = $1", [stationId])).rows[0]
    }
    assert.deepEqual(await times(id), { type: 'session', name: 'Late workshop', s: '2027-02-28T04:00', e: '2027-02-28T06:30' }) // CST is UTC-6
    await as('authenticated', organizer)
    await db.query("select public.save_station($1, 'meal', '  Late snack  ', '2027-07-01T12:00', '2027-07-01T13:00')", [id])
    assert.deepEqual(await times(id), { type: 'meal', name: 'Late snack', s: '2027-07-01T17:00', e: '2027-07-01T18:00' }) // CDT is UTC-5
    await as('authenticated', organizer)
    await assert.rejects(db.query("select public.save_station('00000000-0000-4000-8000-0000000000ff', 'meal', 'X', '2027-02-27T12:00', '2027-02-27T13:00')"), /Station not found/)
    await assert.rejects(db.query("select public.save_station(null, 'lunch', 'X', '2027-02-27T12:00', '2027-02-27T13:00')"), /Invalid station type/)
    await assert.rejects(db.query("select public.save_station(null, 'meal', '   ', '2027-02-27T12:00', '2027-02-27T13:00')"), /Invalid station name/)
    await assert.rejects(db.query("select public.save_station(null, 'meal', 'X', '2027-02-27T14:00', '2027-02-27T13:00')"), /end after it starts/)
    await as('authenticated', hacker)
    await assert.rejects(db.query("select public.save_station(null, 'meal', 'X', '2027-02-27T12:00', '2027-02-27T13:00')"), /Permission denied/)
    await as('anon')
    await assert.rejects(db.query("select public.save_station(null, 'meal', 'X', '2027-02-27T12:00', '2027-02-27T13:00')"), /permission denied/)
    await as('postgres')
    await db.query('delete from public.stations where id = $1', [id])
  })
  await t.test('deleting a station needs an explicit yes when it has check-ins, and the audit log survives', async () => {
    await as('authenticated', organizer)
    const id = (await db.query("select public.save_station(null, 'session', 'Doomed workshop', '2027-02-27T09:00', '2027-02-27T10:00') as value")).rows[0].value
    await scan(id, hackerPass)
    await assert.rejects(db.query('select public.delete_station($1, false)', [id]), /Station has check-ins/)
    assert.equal((await db.query('select public.delete_station($1, true) as value', [id])).rows[0].value, 1)
    await assert.rejects(db.query('select public.delete_station($1, true)', [id]), /Station not found/)
    // unmark, then delete: the log keeps the station's name even though the station is gone
    const second = (await db.query("select public.save_station(null, 'meal', 'Gone snack', '2027-02-27T09:00', '2027-02-27T10:00') as value")).rows[0].value
    await scan(second, hackerPass)
    await db.query('select public.remove_station_check_in($1,$2)', [second, hacker])
    assert.equal((await db.query('select public.delete_station($1, false) as value', [second])).rows[0].value, 0)
    const entry = (await db.query('select * from public.station_unmark_log(200)')).rows.find((r) => r.log_station_name === 'Gone snack')
    assert.ok(entry)
    await as('authenticated', hacker)
    await assert.rejects(db.query('select public.delete_station($1, true)', [lunch]), /Permission denied/)
    await as('anon')
    await assert.rejects(db.query('select public.delete_station($1, true)', [lunch]), /permission denied/)
  })
  await t.test('the CSV export lists check-ins for organizers only', async () => {
    await as('postgres')
    const expected = Number((await db.query('select count(*) as n from public.station_check_ins')).rows[0].n)
    await as('authenticated', organizer)
    const all = (await db.query('select * from public.station_export()')).rows
    assert.equal(all.length, expected)
    assert.equal(all[0].export_station_name, 'Saturday lunch') // earliest station first
    assert.ok(all.every((r) => r.export_attendee_name && r.export_scanned_at))
    const one = (await db.query('select * from public.station_export($1)', [workshop])).rows
    assert.deepEqual(one.map((r) => [r.export_station_name, r.export_attendee_name]), [['Intro workshop', 'Ada Lovelace']])
    await as('authenticated', hacker)
    await assert.rejects(db.query('select * from public.station_export()'), /Permission denied/)
    await as('anon')
    await assert.rejects(db.query('select * from public.station_export()'), /permission denied/)
  })
  await t.test('removing the organizer role immediately blocks scans', async () => {
    await as('postgres')
    await db.query("update auth.users set raw_app_meta_data='{}' where id=$1", [organizer])
    await as('authenticated', organizer)
    await assert.rejects(scan(lunch, hackerPass), /Permission denied/)
  })
  await t.test('deleting a station removes its check-ins', async () => {
    await as('postgres')
    await db.query('delete from public.stations where id=$1', [workshop])
    assert.equal((await db.query('select * from public.station_check_ins where station_id=$1', [workshop])).rows.length, 0)
  })
  await db.close()
})
