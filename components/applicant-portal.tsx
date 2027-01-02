'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  applicationLabels, createApplication, experienceOptions, hackathonOptions, validateResponses, validateResume,
  wordCount, yesNoOptions, type Application as ApplicationRecord, type ApplicationReceipt, type ApplicationRepository, type Responses,
} from '@/lib/hackathon-application'
import { SchoolPicker } from '@/components/school-picker'
import { apiApplicationRepository } from '@/lib/api-application-repository'

const fields = [
  { key: 'firstName', type: 'text', autoComplete: 'given-name' },
  { key: 'lastName', type: 'text', autoComplete: 'family-name' },
  { key: 'email', type: 'email', autoComplete: 'section-school email',
    placeholder: 'you@school.ac.uk',
    help: 'Use a .edu, .ca, .ac.* or .edu.* address. We use it to verify student status and, with your permission, include it in sponsor recruiting packets.' },
  { key: 'personalEmail', type: 'email', autoComplete: 'section-personal email',
    placeholder: 'you@gmail.com',
    help: 'We’ll send application updates and event logistics here because university servers often block our emails or mark them as spam. Leave blank to use your school email.' },
  { key: 'phone', type: 'tel', autoComplete: 'tel' },
  { key: 'age', type: 'text', autoComplete: 'off' },
  { key: 'major', type: 'text', autoComplete: 'off' },
] as const

const mlh = 'https://github.com/MLH/mlh-policies/blob/main/'
const policyLink = (path: string, label: string) => (
  <a href={mlh + path} target="_blank" rel="noreferrer" className="underline underline-offset-4">{label}</a>
)

function formatTime(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function ApplicantPortal({ repository = apiApplicationRepository }: { repository?: ApplicationRepository }) {
  const [application, setApplication] = useState<ApplicationRecord | ApplicationReceipt | null>(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [fileError, setFileError] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [resumeUrl, setResumeUrl] = useState('')
  const dirty = useRef(false)
  const latestDraft = useRef<ApplicationRecord | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const errorRef = useRef<HTMLParagraphElement>(null)
  const receiptRef = useRef<HTMLHeadingElement>(null)
  const reviewRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let active = true
    repository.load().then(saved => {
      if (!active) return
      const initial = saved ?? createApplication()
      setApplication(initial)
      if (initial.status === 'draft') {
        latestDraft.current = initial
        setSaveMessage(saved ? `Application loaded. Last saved ${formatTime(initial.updatedAt)}.` : 'Your progress saves automatically to your account.')
      }
    }).catch(reason => { if (active) setLoadError(reason.message) })
    return () => { active = false }
  }, [repository])

  const resume = application?.status === 'draft' ? application.resume : null
  useEffect(() => {
    if (!resume) { setResumeUrl(''); return }
    const url = URL.createObjectURL(resume)
    setResumeUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [resume])

  useEffect(() => {
    if (!application || application.status !== 'draft' || !dirty.current || busy) return
    const timeout = setTimeout(() => { void save(application) }, 500)
    return () => clearTimeout(timeout)
    // Save follows changes to the draft, not updates to save feedback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application, busy])

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  useEffect(() => {
    if (application?.status === 'submitted') receiptRef.current?.focus()
    else if (reviewing) reviewRef.current?.focus()
  }, [application?.status, reviewing])

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  function enqueue<T,>(operation: () => Promise<T>): Promise<T> {
    const next = queue.current.then(operation, operation)
    queue.current = next.catch(() => {})
    return next
  }

  async function save(snapshot: ApplicationRecord) {
    setSaveMessage('Saving…')
    try {
      await enqueue(() => repository.saveDraft(snapshot))
      // A newer edit must still be marked unsaved while an older write finishes.
      if (latestDraft.current === snapshot) {
        dirty.current = false
        setSaveMessage(`Saved at ${formatTime(snapshot.updatedAt)}.`)
        setError('')
      }
    } catch (reason) {
      setSaveMessage('Not saved. Keep this page open.')
      setError(reason instanceof Error ? reason.message : 'Could not save your progress. Try again.')
    }
  }

  function update(patch: Partial<ApplicationRecord>) {
    if (!application || application.status !== 'draft') return
    const next = { ...application, ...patch, updatedAt: new Date().toISOString() }
    latestDraft.current = next
    dirty.current = true
    setReviewing(false)
    setApplication(next)
    setSaveMessage('Unsaved changes…')
    setError('')
  }

  function updateResponse<K extends keyof Responses>(key: K, value: Responses[K]) {
    if (application?.status === 'draft') update({ responses: { ...application.responses, [key]: value } })
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (application?.status !== 'draft') return
    const problem = validateResponses(application.responses)
    if (problem) { setError(problem); return }
    setError('')
    setReviewing(true)
  }

  async function submit() {
    if (application?.status !== 'draft' || busy) return
    setBusy(true)
    setError('')
    try {
      const submitted = await enqueue(() => repository.submit(application))
      dirty.current = false
      latestDraft.current = null
      setApplication(submitted)
      setReviewing(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Submission failed. Your application has not been submitted. Try again.')
    } finally { setBusy(false) }
  }

  if (loadError) return <p role="alert" className="mt-8 rounded-lg border border-border p-5">{loadError} Reload this page to try again.</p>
  if (!application) return <p role="status" className="mt-8">Loading your application…</p>

  if (application.status === 'submitted') {
    return (
      <section aria-labelledby="receipt-title" className="mt-10 rounded-lg border border-border p-5 sm:p-6">
        <h2 id="receipt-title" tabIndex={-1} ref={receiptRef} className="text-xl font-medium">Application submitted</h2>
        <time dateTime={application.submittedAt} className="mt-2 block text-sm text-muted-foreground">
          {formatTime(application.submittedAt)}
        </time>
      </section>
    )
  }

  const r = application.responses
  const count = wordCount(r.hotTake)
  const selectClass = 'w-full rounded-md border border-input bg-card p-3'
  const agreements = [
    { key: 'conduct', required: true, prompt: <>I have read and agree to the {policyLink('code-of-conduct.md', 'MLH Code of Conduct')}.</> },
    { key: 'sponsorSharing', required: false, prompt: applicationLabels.sponsorSharing },
    { key: 'mlhTerms', required: true, prompt: <>I authorize to share my application/registration information with Major League Hacking for event administration, ranking, and MLH administration in-line with the {policyLink('privacy-policy.md', 'MLH Privacy Policy')}. I further agree to the terms of both the {policyLink('contest-terms.md', 'MLH Contest Terms and Conditions')} and the {policyLink('privacy-policy.md', 'MLH Privacy Policy')}.</> },
    { key: 'liability', required: true, prompt: applicationLabels.liability },
  ] as const
  const renderAgreement = ({ key, required, prompt }: (typeof agreements)[number]) => (
    <div key={key} className="space-y-2">
      <p id={`prompt-${key}`}>{prompt}</p>
      <label className="flex items-center gap-2">
        <input type="checkbox" required={required} checked={r[key]} aria-describedby={`prompt-${key}`}
          onChange={event => updateResponse(key, event.target.checked)} />
        Yes
      </label>
    </div>
  )
  const renderYesNo = (key: 'mlhEmails' | 'likeness' | 'accessibility') => (
    <fieldset key={key}>
      <legend className="mb-2">{applicationLabels[key]}</legend>
      <div className="flex gap-5">
        {yesNoOptions.map(option => <label key={option} className="flex items-center gap-2">
          <input type="radio" name={key} value={option} required checked={r[key] === option}
            onChange={() => updateResponse(key, option)} className="size-4 accent-primary" />{option}
        </label>)}
      </div>
    </fieldset>
  )

  return (
    <div className="mt-10">
      <h2 className="border-b border-border pb-5 text-xl font-medium">Your application · Draft</h2>
      <p role="status" aria-live="polite" className="mt-4 text-sm text-muted-foreground">{saveMessage}</p>

      <p ref={errorRef} tabIndex={-1} role={error ? 'alert' : undefined} className={error ? 'mt-5 rounded-lg border border-primary p-4 text-sm' : 'sr-only'}>{error}</p>

      <form onSubmit={review} className="mt-8 space-y-10">
        <p className="text-sm text-muted-foreground">Fields are required unless marked optional. You can save an incomplete draft.</p>
        <fieldset disabled={busy}>
          <legend className="mb-5 text-lg font-medium">Personal information</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {fields.map(field => (
              <div key={field.key}>
                <label htmlFor={field.key} className="mb-2 block text-sm">{applicationLabels[field.key]}{field.key === 'personalEmail' && ' (optional)'}</label>
                <input id={field.key} name={field.key} type={field.type} autoComplete={field.autoComplete}
                  required={field.key !== 'personalEmail'} value={r[field.key]}
                  maxLength={field.type === 'email' ? 254 : field.key === 'age' ? 3 : 200}
                  placeholder={'placeholder' in field ? field.placeholder : undefined}
                  aria-describedby={'help' in field ? field.key + '-help' : undefined}
                  inputMode={field.key === 'age' ? 'numeric' : undefined}
                  onChange={event => updateResponse(field.key, event.target.value)} />
                {'help' in field && <p id={field.key + '-help'} className="mt-2 text-sm text-muted-foreground">{field.help}</p>}
              </div>
            ))}
            <div className="sm:col-span-2">
              <SchoolPicker responses={r} onChange={school => update({ responses: { ...r, ...school } })} />
            </div>
          </div>
        </fieldset>

        <fieldset disabled={busy} className="space-y-5">
          <legend className="mb-5 text-lg font-medium">Application</legend>
          {([['experience', experienceOptions], ['hackathons', hackathonOptions]] as const).map(([key, options]) => (
            <div key={key}>
              <label htmlFor={key} className="mb-2 block text-sm">{applicationLabels[key]}</label>
              <select id={key} required className={selectClass} value={r[key]} onChange={event => updateResponse(key, event.target.value)}>
                <option value="" disabled>Select an option</option>
                {options.map(option => <option key={option}>{option}</option>)}
              </select>
            </div>
          ))}
          {(['github', 'linkedin'] as const).map(key => (
            <div key={key}>
              <label htmlFor={key} className="mb-2 block text-sm">{applicationLabels[key]} (optional)</label>
              <input id={key} type="url" maxLength={500} value={r[key]} onChange={event => updateResponse(key, event.target.value)} />
            </div>
          ))}
          <div>
            <label htmlFor="resume" className="mb-2 block text-sm">Résumé (optional)</label>
            <input id="resume" type="file" accept=".pdf,application/pdf"
              aria-describedby="resume-help resume-error" aria-invalid={Boolean(fileError)}
              onChange={event => {
                const file = event.target.files?.[0]
                if (!file) { setFileError(''); return }
                const problem = validateResume(file)
                setFileError(problem ?? '')
                if (problem) { event.target.value = ''; return }
                update({ resume: file })
              }} />
            <p id="resume-help" className="mt-2 text-sm text-muted-foreground">PDF, up to 4 MB.</p>
            <p id="resume-error" role={fileError ? 'alert' : undefined} className="mt-2 text-sm text-primary">{fileError}</p>
            {application.resume && resumeUrl && <p className="mt-2 break-all text-sm"><a href={resumeUrl} download={application.resume.name} className="underline underline-offset-4">{application.resume.name}</a></p>}
          </div>
          <div>
            <label htmlFor="ai-answer" className="mb-2 block text-sm">{applicationLabels.aiAnswer}</label>
            <textarea id="ai-answer" required rows={5} maxLength={4000} value={r.aiAnswer}
              onChange={event => updateResponse('aiAnswer', event.target.value)} />
          </div>
          <div>
            <label htmlFor="hot-take" className="mb-2 block text-sm">{applicationLabels.hotTake}</label>
            <input id="hot-take" required maxLength={500} aria-describedby="word-count" aria-invalid={count > 15}
              value={r.hotTake} onChange={event => updateResponse('hotTake', event.target.value)} />
            <p id="word-count" className={`mt-2 text-sm ${count > 15 ? 'text-primary' : 'text-muted-foreground'}`}>{count} / 15 words</p>
          </div>
        </fieldset>

        <fieldset disabled={busy} className="space-y-6 text-sm">
          <legend className="mb-5 text-lg font-medium">Agreements and accommodations</legend>
          {agreements.slice(0, 3).map(renderAgreement)}
          {renderYesNo('mlhEmails')}
          {renderAgreement(agreements[3])}
          {renderYesNo('likeness')}
          {renderYesNo('accessibility')}
        </fieldset>

        <div className="border-t border-border pt-6">
          <p className="mb-5 text-sm text-muted-foreground">Review your answers above. Once submitted, your application cannot be changed.</p>
          {reviewing ? <div className="rounded-lg border border-primary p-5">
            <h3 className="font-medium" tabIndex={-1} ref={reviewRef}>Ready to submit?</h3>
            <p className="mt-2 text-sm text-muted-foreground">Confirm that you’re ready to send your application to the organizers.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={() => void submit()} className="portal-primary">{busy ? 'Submitting…' : 'Confirm submission'}</button>
              <button type="button" disabled={busy} onClick={() => setReviewing(false)} className="portal-secondary">Keep editing</button>
            </div>
          </div> : <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="portal-primary">Review and submit</button>
            <button type="button" disabled={busy} className="portal-secondary" onClick={() => void save(application)}>Save progress</button>
            <span aria-hidden="true" className="self-center text-sm text-muted-foreground">{saveMessage}</span>
          </div>}
        </div>
      </form>
    </div>
  )
}
