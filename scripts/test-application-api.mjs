// Run against the local dev server. This script removes only its own test row.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { openApplicationDatabase } from '../lib/server/application-database.ts'
import { agreementTopics } from '../lib/application.ts'

const origin = 'http://localhost:3000'
const endpoint = `${origin}/api/application`
const initial = await fetch(endpoint)
assert.equal(initial.status, 200)
const cookie = initial.headers.get('set-cookie').split(';')[0]
const owner = createHash('sha256').update(cookie.split('=')[1]).digest('hex')
const responses = {
  name: 'API Test Applicant', email: 'api-test@example.com', phone: '555-0100',
  school: 'Test University', graduationYear: '2027', major: 'Testing',
  answer: 'A short test response.', agreements: [...agreementTopics],
}
const pdf = '%PDF-1.4\nSynthetic API test attachment.'
const organizerEndpoint = `${origin}/api/organizer-review`
let organizerCookie = ''

async function organizerRequest(body) {
  return fetch(organizerEndpoint, {
    method: 'POST', headers: { Cookie: organizerCookie, Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
}

async function write(action, attachment = null) {
  const body = new FormData()
  body.set('action', action)
  body.set('responses', JSON.stringify(responses))
  if (attachment) body.set('resume', attachment)
  return fetch(endpoint, { method: 'POST', headers: { Cookie: cookie, Origin: origin }, body })
}

try {
  const rejectedOrigin = await fetch(endpoint, { method: 'POST', headers: { Cookie: cookie, Origin: 'https://example.com' } })
  assert.equal(rejectedOrigin.status, 403)
  assert.equal((await write('submit')).status, 400)
  assert.equal((await write('save', new File(['invalid'], 'bad.pdf', { type: 'application/pdf' }))).status, 400)

  const saved = await write('save', new File([pdf], 'api-test.pdf', { type: 'application/pdf' }))
  assert.equal(saved.status, 200, await saved.clone().text())
  const draft = (await saved.json()).application
  assert.equal(draft.status, 'draft')
  const database = openApplicationDatabase()
  try {
    const row = database.prepare('SELECT responses, resume_data FROM applications WHERE owner_key = ?').get(owner)
    assert.equal(JSON.parse(row.responses).name, responses.name)
    assert.equal(Buffer.from(row.resume_data).toString(), pdf)
  } finally { database.close() }

  const restored = await fetch(endpoint, { headers: { Cookie: cookie } })
  assert.equal((await restored.json()).application.id, draft.id)
  const attachment = await fetch(`${endpoint}?resume=1`, { headers: { Cookie: cookie } })
  assert.equal(await attachment.text(), pdf)
  const otherBrowser = await fetch(endpoint)
  assert.equal((await otherBrowser.json()).application, null)
  assert.equal((await fetch(`${endpoint}?resume=1`)).status, 404)

  const submitted = await write('submit')
  assert.equal(submitted.status, 200)
  assert.equal((await submitted.json()).application.status, 'submitted')
  assert.equal((await write('save')).status, 409)
  assert.equal((await write('submit')).status, 409)
  for (const suffix of ['', `?id=${draft.id}`, `?id=${draft.id}&resume=1`]) {
    assert.equal((await fetch(organizerEndpoint + suffix, { headers: { Cookie: cookie } })).status, 401)
  }
  assert.equal((await organizerRequest({ action: 'decision', id: draft.id, decision: 'accepted', revision: 0 })).status, 401)
  assert.equal((await organizerRequest({ action: 'login', password: 'incorrect-password' })).status, 401)
  const login = await organizerRequest({ action: 'login', password: process.env.ORGANIZER_REVIEW_PASSWORD || 'priscilla' })
  assert.equal(login.status, 200, await login.clone().text())
  assert.match(login.headers.get('set-cookie'), /HttpOnly/i)
  organizerCookie = login.headers.get('set-cookie').split(';')[0]
  const reviewList = await fetch(organizerEndpoint, { headers: { Cookie: organizerCookie } })
  assert.ok((await reviewList.json()).applications.some(item => item.id === draft.id && item.decision === null))
  const reviewResume = await fetch(`${organizerEndpoint}?id=${draft.id}&resume=1`, { headers: { Cookie: organizerCookie } })
  assert.equal(await reviewResume.text(), pdf)
  const decision = await organizerRequest({ action: 'decision', id: draft.id, decision: 'accepted', revision: 0 })
  assert.equal(decision.status, 200)
  assert.equal((await decision.json()).application.decision, 'accepted')
  assert.equal((await organizerRequest({ action: 'decision', id: draft.id, decision: 'rejected', revision: 0 })).status, 409)
  const privateResult = (await (await fetch(endpoint, { headers: { Cookie: cookie } })).json()).application
  assert.equal(privateResult.status, 'submitted')
  assert.equal('decision' in privateResult, false)
  assert.equal((await organizerRequest({ action: 'logout' })).status, 200)
  assert.equal((await fetch(organizerEndpoint, { headers: { Cookie: organizerCookie } })).status, 401)
  organizerCookie = ''
  console.log('API checks passed: SQLite persistence, résumé download, cookie isolation, validation, origin checks, and submission lock.')
  console.log('Organizer API checks passed: password gate, protected downloads, private decisions, stale-write checks, and sign-out.')
} finally {
  if (organizerCookie) await organizerRequest({ action: 'logout' })
  const database = openApplicationDatabase()
  try { database.prepare('DELETE FROM applications WHERE owner_key = ?').run(owner) }
  finally { database.close() }
}
