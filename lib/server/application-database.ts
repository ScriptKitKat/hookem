import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { validateApplication, type ApplicationResponses } from '../application.ts'

export const defaultDatabasePath = join(process.cwd(), 'data', 'applications.sqlite')

export class ApplicationError extends Error {
  status: number
  constructor(message: string, status = 400) { super(message); this.status = status }
}

export type StoredApplication = {
  version: 1
  id: string
  event: '2027'
  status: 'draft' | 'submitted'
  responses: ApplicationResponses
  resume: { name: string; type: string; size: number; lastModified: number } | null
  updatedAt: string
  submittedAt: string | null
}

type Row = {
  id: string; status: 'draft' | 'submitted'; responses: string
  resume_name: string | null; resume_type: string | null; resume_modified: number | null
  resume_size: number | null; updated_at: string; submitted_at: string | null
}

export function openApplicationDatabase(path = defaultDatabasePath) {
  mkdirSync(dirname(path), { recursive: true })
  const database = new DatabaseSync(path, { timeout: 5000 })
  try {
    database.exec('PRAGMA foreign_keys = ON')
    database.exec(readFileSync(join(process.cwd(), 'database', 'schema.sql'), 'utf8'))
    return database
  } catch (error) { database.close(); throw error }
}

export function parseResponses(value: unknown): ApplicationResponses {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApplicationError('Invalid application responses.')
  const input = value as Record<string, unknown>
  const result: Record<string, unknown> = {}
  for (const key of ['name', 'email', 'phone', 'school', 'graduationYear', 'major', 'answer']) {
    const field = input[key]
    if (typeof field !== 'string' || field.length > (key === 'answer' ? 15000 : 200)) {
      throw new ApplicationError(`Invalid value for ${key}.`)
    }
    result[key] = field
  }
  if (!Array.isArray(input.agreements) || input.agreements.length > 4 || input.agreements.some(item => typeof item !== 'string' || item.length > 100)) {
    throw new ApplicationError('Invalid agreements.')
  }
  result.agreements = [...new Set(input.agreements)]
  return result as ApplicationResponses
}

export function readApplication(database: DatabaseSync, ownerKey: string): StoredApplication | null {
  const row = database.prepare(`
    SELECT id, status, responses, resume_name, resume_type, resume_modified,
      length(resume_data) AS resume_size, updated_at, submitted_at
    FROM applications WHERE owner_key = ?
  `).get(ownerKey) as Row | undefined
  if (!row) return null
  return {
    version: 1, id: row.id, event: '2027', status: row.status,
    responses: JSON.parse(row.responses),
    resume: row.resume_name ? {
      name: row.resume_name, type: row.resume_type!, size: row.resume_size!, lastModified: row.resume_modified!,
    } : null,
    updatedAt: row.updated_at, submittedAt: row.submitted_at,
  }
}

export function readResume(database: DatabaseSync, ownerKey: string) {
  return database.prepare('SELECT resume_name AS name, resume_type AS type, resume_data AS data FROM applications WHERE owner_key = ? AND resume_data IS NOT NULL')
    .get(ownerKey) as { name: string; type: string; data: Uint8Array } | undefined
}

export async function writeApplication(database: DatabaseSync, ownerKey: string, input: {
  responses: unknown; resume: File | null; submit: boolean
}): Promise<StoredApplication> {
  const responses = parseResponses(input.responses)
  const file = input.resume
  let bytes: Buffer | null = null
  if (file) {
    if (!file.name.toLowerCase().endsWith('.pdf') || file.type !== 'application/pdf' || file.size === 0 || file.size > 5 * 1024 * 1024 || file.name.length > 255) {
      throw new ApplicationError('Choose a nonempty PDF résumé up to 5 MB.')
    }
    bytes = Buffer.from(await file.arrayBuffer())
    if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new ApplicationError('The résumé must be a PDF file.')
  }

  // Read/validate/write under one lock so another request cannot edit a submission.
  database.exec('BEGIN IMMEDIATE')
  try {
    const previous = readApplication(database, ownerKey)
    if (previous?.status === 'submitted') throw new ApplicationError('This application is already submitted. Reload to view your receipt.', 409)
    const oldResume = !file ? readResume(database, ownerKey) : undefined
    const resume = file ?? (oldResume ? new File([new Uint8Array(oldResume.data)], oldResume.name, { type: oldResume.type }) : null)
    const now = new Date().toISOString()
    if (input.submit) {
      const problem = validateApplication({
        version: 1, id: previous?.id ?? '', event: '2027', status: 'draft',
        responses, resume, updatedAt: now, submittedAt: null,
      })
      if (problem) throw new ApplicationError(problem)
    }
    if (!previous) {
      database.prepare(`INSERT INTO applications (id, owner_key, status, responses, created_at, updated_at)
        VALUES (?, ?, 'draft', ?, ?, ?)`).run(randomUUID(), ownerKey, JSON.stringify(responses), now, now)
    }
    database.prepare(`UPDATE applications SET responses = ?, updated_at = ? WHERE owner_key = ?`)
      .run(JSON.stringify(responses), now, ownerKey)
    if (file && bytes) {
      database.prepare(`UPDATE applications SET resume_name = ?, resume_type = ?, resume_modified = ?, resume_data = ? WHERE owner_key = ?`)
        .run(file.name, file.type, file.lastModified, bytes, ownerKey)
    }
    if (input.submit) {
      database.prepare(`UPDATE applications SET status = 'submitted', submitted_at = ? WHERE owner_key = ?`).run(now, ownerKey)
    }
    const result = readApplication(database, ownerKey)!
    database.exec('COMMIT')
    return result
  } catch (error) { database.exec('ROLLBACK'); throw error }
}
