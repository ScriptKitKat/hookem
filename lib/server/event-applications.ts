import { createClient } from '@supabase/supabase-js'
import { createClient as sessionClient } from '@/lib/supabase/server'
import { readResponses, schoolName, type ApplicationReceipt, type Responses, type ResumeInfo, type StoredApplication } from '@/lib/hackathon-application'
import type { ApplicationResponses as LegacyResponses } from '@/lib/application'
import type { ReviewDecision, ReviewSummary } from '@/lib/organizer-review'

export class RequestError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}

export async function applicationUser() {
  const client = await sessionClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) throw new RequestError('Sign in to continue.', 401)
  return { client, user }
}

export async function requireOrganizer() {
  const { client, user } = await applicationUser()
  const { data, error } = await client.rpc('can_scan_user_qr')
  if (error || data !== true) throw new RequestError('Organizer access is required.', 403)
  return user
}

export function applicationDatabase() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) throw new RequestError('Application storage is unavailable. Contact an organizer.', 503)
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

type ApplicationRow = {
  id: string
  status: 'draft' | 'submitted'
  responses: Responses | LegacyResponses
  resume: ResumeInfo | null
  updated_at: string
  submitted_at: string | null
  reviewed_at: string | null
  decision: ReviewDecision | null
  revision: number
  reviewer: string | null
}

export const applicationColumns = 'id,status,responses,resume,updated_at,submitted_at,reviewed_at,decision,revision,reviewer'

export function ownApplication(row: ApplicationRow): StoredApplication | ApplicationReceipt {
  if (row.status === 'submitted') {
    if (!row.submitted_at) throw new Error('Submitted application is missing its timestamp.')
    return { status: 'submitted', submittedAt: row.submitted_at }
  }

  const responses = readResponses(row.responses)
  if (!responses) throw new Error('Stored application has an unexpected response format.')
  return {
    id: row.id, status: row.status, responses, resume: row.resume, version: 1, event: '2027',
    updatedAt: row.updated_at, submittedAt: null,
  }
}

export function reviewSummary(row: ApplicationRow): ReviewSummary {
  const r = row.responses
  return {
    id: row.id,
    name: 'firstName' in r ? [r.firstName, r.lastName].join(' ').trim() : r.name,
    email: r.email, school: 'schoolOther' in r ? schoolName(r) : r.school,
    submittedAt: row.submitted_at!, reviewedAt: row.reviewed_at, decision: row.decision, revision: row.revision,
  }
}

export function reviewDetail(row: ApplicationRow) {
  return { ...reviewSummary(row), responses: row.responses, resume: row.resume, reviewer: row.reviewer }
}

export async function resumeResponse(
  db: ReturnType<typeof applicationDatabase>, id: string, resume: ResumeInfo | null, headers: Record<string, string>,
) {
  if (!resume) throw new RequestError('Résumé not found.', 404)
  const { data, error } = await db.from('event_application_resumes').select('data').eq('application_id', id).maybeSingle()
  if (error) throw new Error(error.code)
  if (!data || typeof data.data !== 'string' || !/^\\x(?:[\da-f]{2})+$/i.test(data.data)) {
    throw new RequestError('Résumé not found.', 404)
  }
  const bytes = Buffer.from(data.data.slice(2), 'hex')
  const safeName = encodeURIComponent(resume.name.toWellFormed()).replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16))
  return new Response(new Uint8Array(bytes), {
    headers: { ...headers, 'Content-Type': 'application/pdf', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="resume.pdf"; filename*=UTF-8''${safeName}` },
  })
}

export async function boundedBody(request: Request, limit: number) {
  const reader = request.body?.getReader()
  if (!reader) throw new RequestError('Missing request data.')
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const chunk = await reader.read()
    if (chunk.done) return Buffer.concat(chunks)
    size += chunk.value.length
    if (size > limit) { await reader.cancel(); throw new RequestError('Request is too large.', 413) }
    chunks.push(chunk.value)
  }
}
