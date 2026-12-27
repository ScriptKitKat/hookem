import { NextRequest, NextResponse } from 'next/server'
import { sendSubmissionConfirmation } from '@/lib/server/application-email'
import { readResponses, resumeByteLimit, validateResponses, validateResume } from '@/lib/hackathon-application'
import {
  RequestError, applicationColumns, applicationDatabase, applicationUser, boundedBody, ownApplication, resumeResponse,
} from '@/lib/server/event-applications'

export const runtime = 'nodejs'
const headers = { 'Cache-Control': 'private, no-store' }
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers })

function failure(error: unknown) {
  if (error instanceof RequestError) return json({ error: error.message }, error.status)
  if (error instanceof TypeError || error instanceof SyntaxError) return json({ error: 'Invalid application upload.' }, 400)
  console.error('Application request failed:', error instanceof Error ? error.message : 'Unknown error')
  return json({ error: 'Could not access your application. Please try again.' }, 500)
}

export async function GET(request: NextRequest) {
  try {
    const { user } = await applicationUser()
    const db = applicationDatabase()
    const { data, error } = await db.from('event_applications').select(applicationColumns).eq('owner_id', user.id).maybeSingle()
    if (error) throw new Error(error.code)
    if (request.nextUrl.searchParams.get('resume') === '1') {
      if (!data || data.status !== 'draft') throw new RequestError('Résumé not found.', 404)
      return await resumeResponse(db, data.id, data.resume, headers)
    }
    return json({ application: data ? ownApplication(data) : null })
  } catch (error) { return failure(error) }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'Open the application portal to save your responses.' }, 403)
  try {
    const { user } = await applicationUser()
    const bytes = await boundedBody(request, resumeByteLimit + 64 * 1024)
    const form = await new Response(new Uint8Array(bytes), { headers: { 'Content-Type': request.headers.get('content-type') ?? '' } }).formData()
    const action = form.get('action')
    if (action !== 'save' && action !== 'submit') throw new RequestError('Invalid application action.')
    const responses = readResponses(JSON.parse(String(form.get('responses'))))
    if (!responses) throw new RequestError('Invalid application responses.')
    if (action === 'submit') {
      const problem = validateResponses(responses)
      if (problem) throw new RequestError(problem)
    }
    const file = form.get('resume')
    if (file !== null && !(file instanceof File)) throw new RequestError('Invalid résumé upload.')
    const problem = file && validateResume(file)
    if (problem) throw new RequestError(problem)
    const pdf = file ? Buffer.from(await file.arrayBuffer()) : null
    if (pdf && pdf.subarray(0, 5).toString() !== '%PDF-') throw new RequestError('The résumé must be a PDF file.')
    const { data, error } = await applicationDatabase().rpc('save_event_application', {
      p_owner: user.id, p_responses: responses, p_submit: action === 'submit',
      p_resume: file ? { name: file.name, type: file.type, size: file.size, lastModified: file.lastModified } : null,
      p_resume_base64: pdf?.toString('base64') ?? null,
    })
    if (error?.code === 'P0001') throw new RequestError('This application is already submitted. Reload to view your receipt.', 409)
    if (error) throw new Error(error.code)
    const application = ownApplication(data)
    if (action === 'submit' && application.status === 'submitted') {
      await sendSubmissionConfirmation(data.id, data.responses)
    }
    return json({ application })
  } catch (error) { return failure(error) }
}
