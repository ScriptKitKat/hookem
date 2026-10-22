import { createHash, randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import {
  ApplicationError, openApplicationDatabase, readApplication, readResume, writeApplication,
} from '@/lib/server/application-database'

export const runtime = 'nodejs'
const cookieName = 'hookem-applicant-2027'
const privateHeaders = { 'Cache-Control': 'private, no-store' }

function sessionToken(request: NextRequest) {
  const value = request.cookies.get(cookieName)?.value
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null
}

function ownerKey(token: string) { return createHash('sha256').update(token).digest('hex') }

export async function GET(request: NextRequest) {
  const token = sessionToken(request) ?? randomBytes(32).toString('hex')
  const database = openApplicationDatabase()
  try {
    if (request.nextUrl.searchParams.get('resume') === '1') {
      const resume = readResume(database, ownerKey(token))
      if (!resume) return NextResponse.json({ error: 'Résumé not found.' }, { status: 404, headers: privateHeaders })
      return new NextResponse(new Uint8Array(resume.data), {
        headers: { ...privateHeaders, 'Content-Type': 'application/pdf', 'X-Content-Type-Options': 'nosniff',
          'Content-Disposition': `attachment; filename="resume.pdf"; filename*=UTF-8''${encodeURIComponent(resume.name)}` },
      })
    }
    const response = NextResponse.json({ application: readApplication(database, ownerKey(token)) }, { headers: privateHeaders })
    response.cookies.set(cookieName, token, { httpOnly: true, sameSite: 'strict', secure: request.nextUrl.protocol === 'https:', path: '/', maxAge: 60 * 60 * 24 * 365 })
    return response
  } finally { database.close() }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Open the application portal to save your responses.' }, { status: 403, headers: privateHeaders })
  }
  const token = sessionToken(request)
  if (!token) return NextResponse.json({ error: 'Your browser session is missing. Reload before saving.' }, { status: 401, headers: privateHeaders })
  try {
    // Limit the actual body, not just the caller-supplied Content-Length header.
    const reader = request.body?.getReader()
    if (!reader) throw new ApplicationError('Missing application data.')
    const chunks: Uint8Array[] = []
    let length = 0
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      length += chunk.value.byteLength
      if (length > 6 * 1024 * 1024) { await reader.cancel(); throw new ApplicationError('The application upload is too large.', 413) }
      chunks.push(chunk.value)
    }
    const body = await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': request.headers.get('content-type') ?? '' } }).formData()
    const action = body.get('action')
    if (action !== 'save' && action !== 'submit') throw new ApplicationError('Invalid application action.')
    let responses: unknown
    try { responses = JSON.parse(String(body.get('responses'))) } catch { throw new ApplicationError('Invalid application responses.') }
    const attachment = body.get('resume')
    if (attachment !== null && !(attachment instanceof File)) throw new ApplicationError('Invalid résumé upload.')
    const database = openApplicationDatabase()
    try {
      const application = await writeApplication(database, ownerKey(token), { responses, resume: attachment, submit: action === 'submit' })
      return NextResponse.json({ application }, { headers: privateHeaders })
    } finally { database.close() }
  } catch (error) {
    if (error instanceof ApplicationError) return NextResponse.json({ error: error.message }, { status: error.status, headers: privateHeaders })
    if (error instanceof TypeError) return NextResponse.json({ error: 'Invalid application upload.' }, { status: 400, headers: privateHeaders })
    console.error('Application database request failed:', error)
    return NextResponse.json({ error: 'Could not save to the local database. Your browser draft is kept; please try again.' }, { status: 500, headers: privateHeaders })
  }
}
