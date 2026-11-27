import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loginDestination } from '../lib/auth-navigation.ts'

test('login preserves application and announcement destinations', () => {
  assert.equal(loginDestination('/apply'), '/apply')
  assert.equal(loginDestination('/announcements'), '/announcements')
  assert.equal(loginDestination('/staff/scan'), '/staff/scan')
  assert.equal(loginDestination('/staff/stations'), '/staff/stations')
  assert.equal(loginDestination('/'), '/')
})

test('login rejects external and unsupported destinations', () => {
  for (const value of [undefined, null, '', 'https://example.com', '//example.com', '/\\example.com', '/reset-password', '/apply?next=https://example.com']) {
    assert.equal(loginDestination(value), '/')
  }
})
