import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  ApplicationError, openApplicationDatabase, parseResponses,
  readApplication, readResume, writeApplication,
} from '../lib/server/application-database.ts'
import { agreementTopics } from '../lib/application.ts'

const responses = () => ({
  name: 'Test Applicant', email: 'test@example.com', phone: '555-0100',
  school: 'Test University', graduationYear: '2027', major: 'Computer Science',
  answer: 'A short answer.', agreements: [...agreementTopics],
})
const resume = () => new File(['%PDF-1.4\nSynthetic test attachment.'], 'test-resume.pdf', { type: 'application/pdf', lastModified: 123 })

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'hookem-db-test-'))
  const path = join(directory, 'applications.sqlite')
  let database = openApplicationDatabase(path)
  t.after(() => { database.close(); rmSync(path); rmdirSync(directory) })
  return { get database() { return database }, reopen() { database.close(); database = openApplicationDatabase(path) } }
}

test('draft answers and résumé persist after closing and reopening SQLite', async t => {
  const f = fixture(t)
  const saved = await writeApplication(f.database, 'browser-a', { responses: responses(), resume: resume(), submit: false })
  f.reopen()
  assert.deepEqual(readApplication(f.database, 'browser-a'), saved)
  assert.equal(saved.resume.size, resume().size)
  assert.equal(Buffer.from(readResume(f.database, 'browser-a').data).toString(), '%PDF-1.4\nSynthetic test attachment.')
})

test('text autosaves preserve the existing résumé; submission locks further writes', async t => {
  const f = fixture(t)
  await writeApplication(f.database, 'browser-a', { responses: responses(), resume: resume(), submit: false })
  const updated = { ...responses(), answer: 'An updated answer.' }
  await writeApplication(f.database, 'browser-a', { responses: updated, resume: null, submit: false })
  const submitted = await writeApplication(f.database, 'browser-a', { responses: updated, resume: null, submit: true })
  assert.equal(submitted.status, 'submitted')
  assert.ok(submitted.submittedAt)
  for (const submit of [false, true]) {
    await assert.rejects(writeApplication(f.database, 'browser-a', { responses: responses(), resume: null, submit }), error => error instanceof ApplicationError && error.status === 409)
  }
  f.reopen()
  assert.equal(readApplication(f.database, 'browser-a').responses.answer, updated.answer)
})

test('browser sessions cannot read or overwrite each other’s application', async t => {
  const f = fixture(t)
  await writeApplication(f.database, 'browser-a', { responses: responses(), resume: resume(), submit: false })
  assert.equal(readApplication(f.database, 'browser-b'), null)
  assert.equal(readResume(f.database, 'browser-b'), undefined)
  await writeApplication(f.database, 'browser-b', { responses: { ...responses(), name: 'Another Applicant' }, resume: null, submit: false })
  assert.equal(readApplication(f.database, 'browser-a').responses.name, 'Test Applicant')
  assert.notEqual(readApplication(f.database, 'browser-a').id, readApplication(f.database, 'browser-b').id)
})

test('invalid submissions roll back and leave the saved draft intact', async t => {
  const f = fixture(t)
  await writeApplication(f.database, 'browser-a', { responses: responses(), resume: null, submit: false })
  await assert.rejects(writeApplication(f.database, 'browser-a', { responses: responses(), resume: null, submit: true }), /résumé/)
  await assert.rejects(writeApplication(f.database, 'browser-a', { responses: { ...responses(), answer: 'word '.repeat(201) }, resume: resume(), submit: true }), /200/)
  assert.equal(readApplication(f.database, 'browser-a').status, 'draft')
  assert.equal(readApplication(f.database, 'browser-a').resume, null)
  const valid = await writeApplication(f.database, 'browser-a', { responses: responses(), resume: resume(), submit: true })
  assert.equal(valid.status, 'submitted')
})

test('server rejects malformed responses and non-PDF uploads', async t => {
  const f = fixture(t)
  assert.throws(() => parseResponses({}), /Invalid value/)
  assert.throws(() => parseResponses({ ...responses(), answer: 42 }), /answer/)
  assert.throws(() => parseResponses({ ...responses(), agreements: 'yes' }), /agreements/)
  await assert.rejects(writeApplication(f.database, 'browser-a', { responses: responses(), resume: new File(['not a PDF'], 'bad.pdf', { type: 'application/pdf' }), submit: false }), /PDF/)
  assert.equal(readApplication(f.database, 'browser-a'), null)
})
