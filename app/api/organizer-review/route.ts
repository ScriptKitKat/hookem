import { NextRequest, NextResponse } from 'next/server'
import { ApplicationError, openApplicationDatabase } from '@/lib/server/application-database'
import {
  getReviewApplication, getReviewResume, hasOrganizerSession, listReviewApplications,
  loginOrganizer, logoutOrganizer, organizerCookieName, organizerSessionSeconds, saveReviewDecision,
} from '@/lib/server/organizer-review'
import type { ReviewDecision } from '@/lib/organizer-review'

export const runtime = 'nodejs'
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers })

function failure(error: unknown) {
  if (error instanceof ApplicationError) return json({ error: error.message }, error.status)
  console.error('Organizer review request failed:', error)
  return json({ error: 'Could not access application reviews. Please try again.' }, 500)
}

export async function GET(request: NextRequest) {
  const database = openApplicationDatabase()
  try {
    if (!hasOrganizerSession(database, request.cookies.get(organizerCookieName)?.value)) return json({ error: 'Enter the organizer password to continue.' }, 401)
    const id = request.nextUrl.searchParams.get('id')
    if (!id) return json({ applications: listReviewApplications(database) })
    if (request.nextUrl.searchParams.get('resume') === '1') {
      const resume = getReviewResume(database, id)
      return new NextResponse(new Uint8Array(resume.data), { headers: {
        ...headers, 'Content-Type': 'application/pdf', 'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `attachment; filename="resume.pdf"; filename*=UTF-8''${encodeURIComponent(resume.name)}`,
      } })
    }
    return json({ application: getReviewApplication(database, id) })
  } catch (error) { return failure(error) } finally { database.close() }
}

async function readBody(request: NextRequest) {
  const reader = request.body?.getReader()
  if (!reader) throw new ApplicationError('Missing request data.')
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const chunk = await reader.read()
    if (chunk.done) break
    size += chunk.value.length
    if (size > 4096) { await reader.cancel(); throw new ApplicationError('Request is too large.', 413) }
    chunks.push(chunk.value)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body as Record<string, unknown>
  } catch { throw new ApplicationError('Invalid request data.') }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'Use the organizer review page to continue.' }, 403)
  try {
    const body = await readBody(request)
    const database = openApplicationDatabase()
    try {
      if (body.action === 'login') {
        const token = loginOrganizer(database, body.password)
        const response = json({ ok: true })
        response.cookies.set(organizerCookieName, token, {
          httpOnly: true, sameSite: 'strict', secure: request.nextUrl.protocol === 'https:',
          path: '/api/organizer-review', maxAge: organizerSessionSeconds,
        })
        return response
      }
      const token = request.cookies.get(organizerCookieName)?.value
      if (!hasOrganizerSession(database, token)) return json({ error: 'Your organizer session expired. Enter the password again.' }, 401)
      if (body.action === 'logout') {
        logoutOrganizer(database, token)
        const response = json({ ok: true })
        response.cookies.set(organizerCookieName, '', { path: '/api/organizer-review', maxAge: 0 })
        return response
      }
      if (body.action !== 'decision' || typeof body.id !== 'string' || typeof body.decision !== 'string' || typeof body.revision !== 'number') {
        throw new ApplicationError('Invalid review decision.')
      }
      return json({ application: saveReviewDecision(database, body.id, body.decision as ReviewDecision, body.revision) })
    } finally { database.close() }
  } catch (error) { return failure(error) }
}
