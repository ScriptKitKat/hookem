import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applicationRecipient, sendSubmissionConfirmation } from '../lib/server/application-email.ts'
import { apiApplicationRepository } from '../lib/api-application-repository.ts'
import { createApplication, readResponses, validateResponses, validateResume } from '../lib/hackathon-application.ts'

function complete() {
  return {
    ...createApplication().responses,
    firstName: 'Ada', lastName: 'Lovelace', email: 'ada@utexas.edu', phone: '512-555-0101',
    age: '21', major: 'Computer Science', school: 'Other', schoolOther: 'Example University',
    experience: 'Beginner', hackathons: '1', aiAnswer: 'I like small models. I want to build tools that run offline.',
    hotTake: 'The best interface for some models is a terminal.',
    conduct: true, mlhTerms: true, liability: true, mlhEmails: 'No', likeness: 'No', accessibility: 'No',
  }
}

test('a complete application can decline optional permissions and omit links and résumé', () => {
  const responses = readResponses(complete())
  assert.equal(validateResponses(responses), null)
  assert.equal(responses.sponsorSharing, false)
  assert.equal(responses.likeness, 'No')
  assert.equal(createApplication().resume, null)
})

test('validation enforces school fallback, academic email, a 15-word maximum, and explicit consent answers', () => {
  const valid = complete()
  for (const [patch, message] of [
    [{ schoolOther: ' ' }, /required/],
    [{ email: 'ada@utexas.edu.example.com' }, /\.edu/],
    [{ hotTake: Array(16).fill('word').join(' ') }, /15 words/],
    [{ mlhTerms: false }, /MLH terms/],
    [{ mlhEmails: '' }, /Yes or No/],
    [{ github: 'https://github.com.evil.invalid/ada' }, /GitHub/],
  ]) {
    assert.match(validateResponses(readResponses({ ...valid, ...patch })), message)
  }
  assert.equal(validateResponses(readResponses({ ...valid, hotTake: Array(15).fill('word').join(' ') })), null)
  assert.equal(readResponses({ ...valid, likeness: 'checked' }), null)
})

test('résumés use the PDF type, filename and upload size limits', () => {
  assert.equal(validateResume(new File(['%PDF-1.7'], 'resume.pdf', { type: 'application/pdf' })), null)
  assert.match(validateResume(new File(['plain'], 'resume.txt', { type: 'text/plain' })), /PDF/)
})

test('submitting and returning to the portal use the same receipt without fetching a résumé', async t => {
  const receipt = { status: 'submitted', submittedAt: '2027-01-12T17:30:00.000Z' }
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push([url, options.method ?? 'GET'])
    return Response.json({ application: receipt })
  })

  const application = { ...createApplication(), responses: complete() }
  assert.deepEqual(await apiApplicationRepository.submit(application), receipt)
  assert.deepEqual(await apiApplicationRepository.load(), receipt)
  assert.deepEqual(requests, [['/api/application', 'POST'], ['/api/application', 'GET']])
})

test('academic suffixes match complete domain labels only', () => {
  for (const domain of ['school.EDU', 'cs.school.Ca', 'school.ac.uk', 'school.AC.IN', 'school.edu.au', 'school.edu.mx', 'school.EDU.CN']) {
    assert.equal(validateResponses({ ...complete(), email: 'ada+test@' + domain }), null, domain)
  }
  for (const email of ['ada@gmail.com', 'ada@school.ac', 'ada@school.ac.uk.example', 'ada@-school.ca',
    'ada@school..edu', 'ada@school.edu.123', 'ada@@school.edu', 'ada..b@school.edu', 'ada@school.notedu']) {
    assert.match(validateResponses({ ...complete(), email }), /university email/, email)
  }
})

test('old drafts load without modification and personal email stays optional', () => {
  const { personalEmail, ...old } = complete()
  assert.deepEqual(readResponses(old), complete())
  assert.equal(applicationRecipient(old), old.email)
  assert.equal(applicationRecipient({ ...old, personalEmail: '   ' }), old.email)
  assert.equal(readResponses({ ...old, personalEmail: [] }), null)
  for (const address of ['bad', 'a@@gmail.com', 'ada@-example.com', 'a@x.com,b@y.ca']) {
    assert.match(validateResponses({ ...old, personalEmail: address }), /personal email/)
  }
  const saved = readResponses({ ...old, personalEmail: ' ada+hack@gmail.com ' })
  assert.equal(validateResponses(saved), null)
  assert.equal(saved.email, old.email)
  assert.equal(saved.personalEmail, 'ada+hack@gmail.com')
})

test('confirmation uses a single recipient and tolerates delivery failure', async t => {
  const env = { ...process.env }
  t.after(() => { process.env = env })
  process.env.RESEND_API_KEY = 'test'
  process.env.APPLICATION_EMAIL_FROM = 'team@example.org'
  const recipients = []
  t.mock.method(console, 'error', () => {})
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    recipients.push(JSON.parse(options.body).to)
    if (recipients.length === 2) throw new Error('offline')
    return new Response(null, { status: 202 })
  })
  await sendSubmissionConfirmation('1', { ...complete(), personalEmail: 'ada@gmail.com' })
  await sendSubmissionConfirmation('2', { email: 'ada@utexas.edu' })
  assert.deepEqual(recipients, [['ada@gmail.com'], ['ada@utexas.edu']])
})
