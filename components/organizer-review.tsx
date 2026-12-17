'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { decisionLabels, reviewDecisions, type ReviewApplication, type ReviewDecision, type ReviewSummary } from '@/lib/organizer-review'
import { applicationLabels, schoolName, type Responses } from '@/lib/hackathon-application'

type ApplicationDetail = Omit<ReviewApplication, 'responses'> & { responses: Responses | ReviewApplication['responses'] }

function applicationAnswers(responses: ApplicationDetail['responses']): [string, string][] {
  if ('firstName' in responses) {
    return (Object.entries(applicationLabels) as [keyof typeof applicationLabels, string][]).map(([key, label]): [string, string] => {
      const value = key === 'school' ? schoolName(responses) : responses[key]
      return [label, typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value]
    })
  }
  return [
    ['Full name', responses.name], ['Email', responses.email], ['Phone', responses.phone],
    ['School', responses.school], ['Graduation year', responses.graduationYear], ['Major', responses.major],
    ['Written response', responses.answer], ['Agreements checked', responses.agreements.join(', ')],
  ]
}

const endpoint = '/api/organizer-review'
const formatDate = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function OrganizerReview() {
  const [checking, setChecking] = useState(true)
  const [applications, setApplications] = useState<ReviewSummary[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [decision, setDecision] = useState<ReviewDecision | ''>('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const errorRef = useRef<HTMLParagraphElement>(null)

  async function request(body?: Record<string, unknown>) {
    const response = await fetch(endpoint, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'Could not load application reviews.')
    }
    return data
  }

  useEffect(() => {
    let active = true
    fetch(endpoint, { cache: 'no-store' }).then(async response => {
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not load reviews.')
      if (active) setApplications(data.applications)
    }).catch(reason => { if (active) setError(reason.message) }).finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selected) { setLoadingDetail(false); return }
    const controller = new AbortController()
    setDetail(null); setLoadingDetail(true); setError(''); setMessage('')
    fetch(`${endpoint}?id=${encodeURIComponent(selected)}`, { cache: 'no-store', signal: controller.signal }).then(async response => {
      const data = await response.json()
      if (!response.ok) { throw new Error(data.error || 'Could not open this application.') }
      if (!controller.signal.aborted) { setDetail(data.application); setDecision(data.application.decision ?? '') }
    }).catch(reason => { if (!controller.signal.aborted) setError(reason.message) })
      .finally(() => { if (!controller.signal.aborted) setLoadingDetail(false) })
    return () => controller.abort()
  }, [selected])

  useEffect(() => { if (error) errorRef.current?.focus() }, [error])

  async function refresh() {
    setBusy(true); setError(''); setMessage('')
    try {
      const data = await request()
      setApplications(data.applications)
      // Close the detail so stale decisions cannot overwrite a newer review.
      setSelected(null); setDetail(null)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not refresh applications.') }
    finally { setBusy(false) }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!detail || !decision) return
    setBusy(true); setError(''); setMessage('')
    try {
      const data = await request({ action: 'decision', id: detail.id, decision, revision: detail.revision })
      setDetail(data.application)
      setApplications(current => current.map(item => item.id === data.application.id ? data.application : item))
      setMessage('Internal decision saved.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save the decision.') }
    finally { setBusy(false) }
  }

  const query = search.trim().toLowerCase()
  const visible = applications.filter(item =>
    (!query || `${item.name} ${item.email} ${item.school} ${item.id}`.toLowerCase().includes(query)) &&
    (filter === 'all' || (filter === 'unreviewed' ? item.decision === null : item.decision === filter)))

  return (
    <div className="mt-8">
      <p ref={errorRef} tabIndex={-1} role={error ? 'alert' : undefined} className={error ? 'mb-6 rounded-lg border border-primary p-4' : 'sr-only'}>{error}</p>
      {checking ? <p role="status">Loading applications…</p> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
            <h2 className="text-xl font-medium">Submitted applications <span className="text-muted-foreground">({applications.length})</span></h2>
            <div className="flex gap-3"><button className="portal-secondary" disabled={busy} onClick={() => void refresh()}>Refresh</button></div>
          </div>
          <div className="my-6 grid gap-4 sm:grid-cols-[1fr_14rem]">
            <div><label htmlFor="review-search" className="mb-2 block text-sm">Search applicants</label><input id="review-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, email, school, or ID" /></div>
            <div><label htmlFor="review-filter" className="mb-2 block text-sm">Internal decision</label><select id="review-filter" value={filter} onChange={event => setFilter(event.target.value)} className="min-h-12 w-full rounded-md border border-input bg-card px-3"><option value="all">All applications</option><option value="unreviewed">Not reviewed</option>{reviewDecisions.map(value => <option key={value} value={value}>{decisionLabels[value]}</option>)}</select></div>
          </div>
          {applications.length === 0 ? <p className="rounded-lg border border-border p-6 text-muted-foreground">No submitted applications yet. Drafts stay private to applicants. New submissions will appear here after refreshing.</p> : (
            <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr]">
              <section aria-label="Applicant list" className="rounded-lg border border-border">
                <p role="status" className="border-b border-border p-4 text-sm text-muted-foreground">{visible.length} of {applications.length} applications</p>
                {visible.length === 0 ? <p className="p-4 text-sm">No matching applications.</p> : <ul className="divide-y divide-border">{visible.map(item => <li key={item.id}>
                  <button type="button" aria-pressed={selected === item.id} disabled={busy} onClick={() => setSelected(item.id)} className={`w-full text-left ${selected === item.id ? 'bg-secondary' : 'hover:bg-secondary/50'}`}>
                    <span className="block break-words font-medium">{item.name}</span><span className="mt-1 block break-all text-xs text-muted-foreground">{item.email}</span>
                    <span className="mt-2 block text-xs">{item.decision ? `${decisionLabels[item.decision]} · Unpublished` : 'Not reviewed'}</span>
                  </button>
                </li>)}</ul>}
              </section>
              <section aria-label="Application details" className="min-w-0 rounded-lg border border-border p-5 sm:p-6">
                {loadingDetail ? <p role="status">Loading application…</p> : !detail ? <p className="text-muted-foreground">Select an applicant to review their application.</p> : (
                  <>
                    <h2 className="break-words text-2xl font-medium">{detail.name}</h2>
                    <p className="mt-2 text-sm text-muted-foreground">Submitted {formatDate(detail.submittedAt)}</p>
                    <p className="mt-1 break-all text-xs text-muted-foreground">ID: {detail.id}</p>
                    <dl className="mt-6 space-y-4">
                      {applicationAnswers(detail.responses).map(([label, value]) => (
                        <div key={label} className="border-b border-border pb-3">
                          <dt className="text-sm text-muted-foreground">{label}</dt>
                          <dd className="mt-1 whitespace-pre-wrap break-words">{value || 'No answer provided'}</dd>
                        </div>
                      ))}
                    </dl>
                    <h3 className="mt-8 font-medium">Résumé</h3>{detail.resume ? <a className="mt-3 inline-block break-all underline underline-offset-4" href={`${endpoint}?id=${encodeURIComponent(detail.id)}&resume=1`} download>{detail.resume.name} ({Math.ceil(detail.resume.size / 1024)} KB)</a> : <p className="mt-3 text-sm">No résumé attached.</p>}
                    <form onSubmit={save} className="mt-8 border-t border-border pt-6">
                      <fieldset disabled={busy}><legend className="font-medium">Internal decision</legend><p className="mt-2 text-sm text-muted-foreground">Only organizers can see this decision.</p>
                        <div className="mt-4 flex flex-wrap gap-5">{reviewDecisions.map(value => <label key={value} className="flex min-h-8 items-center gap-2 text-sm"><input type="radio" name="decision" value={value} checked={decision === value} onChange={() => { setDecision(value); setMessage('') }} className="size-4 accent-primary" />{decisionLabels[value]}</label>)}</div>
                        <button type="submit" className="portal-primary mt-5" disabled={busy || !decision || decision === detail.decision}>{busy ? 'Saving…' : 'Save internal decision'}</button>
                      </fieldset>
                      {detail.reviewedAt && <p className="mt-4 text-xs text-muted-foreground">Last saved {formatDate(detail.reviewedAt)} by {detail.reviewer}.</p>}
                      <p role="status" aria-live="polite" className="mt-4 text-sm">{message}</p>
                    </form>
                  </>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  )
}
