import { NextRequest, NextResponse } from 'next/server'
import { reviewDecisions, type ReviewDecision, type ReviewSummary } from '@/lib/organizer-review'
import {
  RequestError, applicationColumns, applicationDatabase, boundedBody, requireOrganizer, resumeResponse, reviewDetail, reviewSummary,
} from '@/lib/server/event-applications'

export const runtime = 'nodejs'
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers })
const isId = (id: unknown): id is string => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)

function failure(error: unknown) {
  if (error instanceof RequestError) return json({ error: error.message }, error.status)
  if (error instanceof SyntaxError) return json({ error: 'Invalid request data.' }, 400)
  console.error('Application review request failed:', error instanceof Error ? error.message : 'Unknown error')
  return json({ error: 'Could not access application reviews. Please try again.' }, 500)
}

export async function GET(request: NextRequest) {
  try {
    await requireOrganizer()
    const db = applicationDatabase()
    const id = request.nextUrl.searchParams.get('id')
    if (!id) {
      const applications: ReviewSummary[] = []
      const pageSize = 100
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await db.from('event_applications').select(applicationColumns).eq('status', 'submitted')
          .order('submitted_at', { ascending: false }).order('id').range(offset, offset + pageSize - 1)
        if (error) throw new Error(error.code)
        applications.push(...data.map(reviewSummary))
        if (data.length < pageSize) break
      }
      return json({ applications })
    }
    if (!isId(id)) throw new RequestError('Application not found.', 404)
    const { data, error } = await db.from('event_applications').select(applicationColumns)
      .eq('status', 'submitted').eq('id', id).maybeSingle()
    if (error) throw new Error(error.code)
    if (!data) throw new RequestError('Application not found.', 404)
    if (request.nextUrl.searchParams.get('resume') === '1') return await resumeResponse(db, id, data.resume, headers)
    return json({ application: reviewDetail(data) })
  } catch (error) { return failure(error) }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'Use the organizer review page to continue.' }, 403)
  try {
    const user = await requireOrganizer()
    const body = JSON.parse((await boundedBody(request, 4096)).toString())
    if (body?.action !== 'decision' || !isId(body.id) || !reviewDecisions.includes(body.decision as ReviewDecision) ||
      !Number.isSafeInteger(body.revision) || body.revision < 0 || body.revision > 2147483647) {
      throw new RequestError('Invalid review decision.')
    }
    const { data, error } = await applicationDatabase().rpc('review_event_application', {
      p_id: body.id, p_reviewer: user.email ?? user.id, p_decision: body.decision, p_revision: body.revision,
    })
    if (error?.code === 'P0001') throw new RequestError('The review changed. Refresh and try again.', 409)
    if (error) throw new Error(error.code)
    if (!data) throw new RequestError('Application not found.', 404)
    return json({ application: reviewDetail(data) })
  } catch (error) { return failure(error) }
}
