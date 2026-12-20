// Run against the local dev server, connected to a staging Supabase project.
import assert from 'node:assert/strict'

const origin = process.env.HOOKEM_TEST_ORIGIN ?? 'http://localhost:3000'
for (const path of ['/api/application', '/api/application?resume=1', '/api/organizer-review', '/api/organizer-review?resume=1']) {
  const response = await fetch(origin + path, { redirect: 'manual' })
  assert.equal(response.status, 401, path)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/, path)
}
const home = await fetch(origin, { redirect: 'manual' })
assert.equal(home.status, 200)
assert.doesNotMatch(await home.text(), /href=["']\/announcements["']/)
const announcements = await fetch(origin + '/announcements', { redirect: 'manual' })
assert.ok([302, 303, 307, 308].includes(announcements.status))
const destination = new URL(announcements.headers.get('location'), origin)
assert.equal(destination.pathname, '/login')
assert.equal(destination.searchParams.get('next'), '/announcements')
for (const path of ['/api/application', '/api/organizer-review']) {
  const response = await fetch(origin + path, { method: 'POST', headers: { Origin: 'https://example.com' } })
  assert.equal(response.status, 403, path)
}
console.log('Anonymous announcement, application, review and résumé access checks passed.')
