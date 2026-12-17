import assert from 'node:assert/strict'
import { test } from 'node:test'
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

test('validation enforces school fallback, .edu, a 15-word maximum, and explicit consent answers', () => {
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
