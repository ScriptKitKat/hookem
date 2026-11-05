import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { openApplicationDatabase, readApplication, writeApplication } from '../lib/server/application-database.ts'
import {
  getReviewApplication, getReviewResume, hasOrganizerSession, listReviewApplications,
  loginOrganizer, logoutOrganizer, saveReviewDecision,
} from '../lib/server/organizer-review.ts'
import { agreementTopics } from '../lib/application.ts'

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'hookem-review-test-'))
  const path = join(directory, 'applications.sqlite')
  const database = openApplicationDatabase(path)
  t.after(() => { database.close(); rmSync(path); rmdirSync(directory) })
  return database
}

const responses = {
  name: 'Review Test', email: 'review-test@example.com', phone: '555-0100', school: 'Test School',
  graduationYear: '2027', major: 'Testing', answer: 'A test answer.', agreements: [...agreementTopics],
}
const submit = database => writeApplication(database, 'test-owner', {
  responses, resume: new File(['%PDF-1.4\nTest résumé.'], 'test.pdf', { type: 'application/pdf' }), submit: true,
})

test('organizer sessions require the correct password and can expire or be revoked', t => {
  const database = fixture(t)
  const configured = process.env.ORGANIZER_REVIEW_PASSWORD || 'priscilla'
  assert.throws(() => loginOrganizer(database, 'wrong'), /Incorrect/)
  const token = loginOrganizer(database, configured)
  assert.equal(hasOrganizerSession(database, token), true)
  assert.equal(hasOrganizerSession(database, '0'.repeat(64)), false)
  database.prepare('UPDATE organizer_sessions SET expires_at = 0').run()
  assert.equal(hasOrganizerSession(database, token), false)
  const next = loginOrganizer(database, configured)
  logoutOrganizer(database, next)
  assert.equal(hasOrganizerSession(database, next), false)
})

test('organizer access limits repeated incorrect password attempts', t => {
  const database = fixture(t)
  for (let i = 0; i < 10; i++) assert.throws(() => loginOrganizer(database, 'wrong'), /Incorrect/)
  assert.throws(() => loginOrganizer(database, process.env.ORGANIZER_REVIEW_PASSWORD || 'priscilla'), error => error.status === 429)
})

test('only submitted applications are listed and their résumé is retrievable', async t => {
  const database = fixture(t)
  const draft = await writeApplication(database, 'draft-owner', { responses, resume: null, submit: false })
  assert.equal(listReviewApplications(database).length, 0)
  assert.throws(() => getReviewApplication(database, draft.id), error => error.status === 404)
  const submitted = await submit(database)
  assert.equal(listReviewApplications(database).length, 1)
  assert.equal(getReviewApplication(database, submitted.id).responses.answer, responses.answer)
  assert.equal(Buffer.from(getReviewResume(database, submitted.id).data).toString(), '%PDF-1.4\nTest résumé.')
})

test('internal decisions are audited, stay private, and reject stale writes', async t => {
  const database = fixture(t)
  const submitted = await submit(database)
  const reviewed = saveReviewDecision(database, submitted.id, 'accepted', 0)
  assert.equal(reviewed.decision, 'accepted')
  assert.equal(reviewed.revision, 1)
  const applicant = readApplication(database, 'test-owner')
  assert.equal(applicant.status, 'submitted')
  assert.equal('decision' in applicant, false)
  assert.throws(() => saveReviewDecision(database, submitted.id, 'rejected', 0), error => error.status === 409)
  assert.throws(() => saveReviewDecision(database, submitted.id, 'invalid', 1), /valid decision/)
  saveReviewDecision(database, submitted.id, 'waitlisted', 1)
  const history = database.prepare('SELECT previous_decision, decision FROM review_history ORDER BY id').all()
  assert.deepEqual(history.map(row => [row.previous_decision, row.decision]), [[null, 'accepted'], ['accepted', 'waitlisted']])
})
