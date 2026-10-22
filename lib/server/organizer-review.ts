import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { ApplicationError } from './application-database.ts'
import type { ReviewApplication, ReviewDecision, ReviewSummary } from '../organizer-review'

export const organizerCookieName = 'hookem-organizer-review'
export const organizerSessionSeconds = 8 * 60 * 60
const hash = (value: string) => createHash('sha256').update(value).digest('hex')

export function hasOrganizerSession(database: DatabaseSync, token?: string): boolean {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false
  return Boolean(database.prepare('SELECT 1 FROM organizer_sessions WHERE token_hash = ? AND expires_at > ?').get(hash(token), Date.now()))
}

export function loginOrganizer(database: DatabaseSync, password: unknown): string {
  const expected = process.env.ORGANIZER_REVIEW_PASSWORD || (process.env.NODE_ENV !== 'production' ? 'priscilla' : null)
  if (!expected) throw new ApplicationError('Organizer access has not been configured.', 503)
  const now = Date.now()
  const limit = database.prepare('SELECT failures, reset_at FROM organizer_login_limit WHERE id = 1').get() as { failures: number; reset_at: number } | undefined
  if (limit && limit.reset_at > now && limit.failures >= 10) throw new ApplicationError('Too many incorrect attempts. Try again in five minutes.', 429)
  const matches = typeof password === 'string' && password.length <= 200 && timingSafeEqual(Buffer.from(hash(password)), Buffer.from(hash(expected)))
  if (!matches) {
    const failures = limit && limit.reset_at > now ? limit.failures + 1 : 1
    const resetAt = limit && limit.reset_at > now ? limit.reset_at : now + 5 * 60 * 1000
    database.prepare('INSERT INTO organizer_login_limit VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET failures = excluded.failures, reset_at = excluded.reset_at').run(failures, resetAt)
    throw new ApplicationError('Incorrect password.', 401)
  }
  database.prepare('DELETE FROM organizer_login_limit WHERE id = 1').run()
  database.prepare('DELETE FROM organizer_sessions WHERE expires_at <= ?').run(now)
  const token = randomBytes(32).toString('hex')
  database.prepare('INSERT INTO organizer_sessions VALUES (?, ?)').run(hash(token), now + organizerSessionSeconds * 1000)
  return token
}

export function logoutOrganizer(database: DatabaseSync, token?: string) {
  if (token) database.prepare('DELETE FROM organizer_sessions WHERE token_hash = ?').run(hash(token))
}

const summaryQuery = `SELECT a.id, json_extract(a.responses, '$.name') AS name,
  json_extract(a.responses, '$.email') AS email, json_extract(a.responses, '$.school') AS school,
  a.submitted_at AS submittedAt, r.decision, r.reviewed_at AS reviewedAt, coalesce(r.revision, 0) AS revision
  FROM applications a LEFT JOIN application_reviews r ON r.application_id = a.id
  WHERE a.status = 'submitted'`

export function listReviewApplications(database: DatabaseSync): ReviewSummary[] {
  return database.prepare(`${summaryQuery} ORDER BY a.submitted_at ASC, a.id ASC`).all() as ReviewSummary[]
}

export function getReviewApplication(database: DatabaseSync, id: string): ReviewApplication {
  const summary = database.prepare(`${summaryQuery} AND a.id = ?`).get(id) as ReviewSummary | undefined
  if (!summary) throw new ApplicationError('Submitted application not found.', 404)
  const detail = database.prepare(`SELECT a.responses, a.resume_name, length(a.resume_data) AS resume_size, r.reviewer
    FROM applications a LEFT JOIN application_reviews r ON r.application_id = a.id WHERE a.id = ?`).get(id) as {
      responses: string; resume_name: string | null; resume_size: number | null; reviewer: string | null
    }
  return { ...summary, responses: JSON.parse(detail.responses),
    resume: detail.resume_name ? { name: detail.resume_name, size: detail.resume_size! } : null, reviewer: detail.reviewer }
}

export function getReviewResume(database: DatabaseSync, id: string) {
  getReviewApplication(database, id)
  const resume = database.prepare('SELECT resume_name AS name, resume_data AS data FROM applications WHERE id = ? AND resume_data IS NOT NULL').get(id) as { name: string; data: Uint8Array } | undefined
  if (!resume) throw new ApplicationError('Résumé not found.', 404)
  return resume
}

export function saveReviewDecision(database: DatabaseSync, id: string, decision: ReviewDecision, revision: number): ReviewApplication {
  if (!['accepted', 'waitlisted', 'rejected'].includes(decision)) throw new ApplicationError('Choose a valid decision.')
  if (!Number.isSafeInteger(revision) || revision < 0) throw new ApplicationError('Invalid review revision.')
  database.exec('BEGIN IMMEDIATE')
  try {
    const current = getReviewApplication(database, id)
    if (current.revision !== revision) throw new ApplicationError('Another organizer changed this review. Refresh the applications before saving again.', 409)
    const now = new Date().toISOString()
    const reviewer = 'Shared organizer'
    database.prepare(`INSERT INTO application_reviews VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(application_id) DO UPDATE SET decision = excluded.decision, reviewed_at = excluded.reviewed_at,
      reviewer = excluded.reviewer, revision = excluded.revision`).run(id, decision, now, reviewer, revision + 1)
    database.prepare(`INSERT INTO review_history (application_id, previous_decision, decision, reviewed_at, reviewer)
      VALUES (?, ?, ?, ?, ?)`).run(id, current.decision, decision, now, reviewer)
    const result = getReviewApplication(database, id)
    database.exec('COMMIT')
    return result
  } catch (error) { database.exec('ROLLBACK'); throw error }
}
