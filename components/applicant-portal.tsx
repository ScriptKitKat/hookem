'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  agreementTopics, createApplication, validateApplication, wordCount,
  type ApplicationRecord, type ApplicationRepository, type ApplicationResponses,
} from '@/lib/application'
import { apiApplicationRepository } from '@/lib/api-application-repository'

const fields = [
  { key: 'name', label: 'Full name', type: 'text', autoComplete: 'name' },
  { key: 'email', label: 'Email address', type: 'email', autoComplete: 'email' },
  { key: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel' },
  { key: 'school', label: 'School name', type: 'text', autoComplete: 'organization' },
  { key: 'graduationYear', label: 'Graduation year', type: 'text', autoComplete: 'off' },
  { key: 'major', label: 'Major of study', type: 'text', autoComplete: 'off' },
] as const

function formatTime(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function ApplicantPortal({ repository = apiApplicationRepository }: { repository?: ApplicationRepository }) {
  const [application, setApplication] = useState<ApplicationRecord | null>(null)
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
      latestDraft.current = initial
      setApplication(initial)
      setSaveMessage(saved ? `Restored from the local database. Last saved ${formatTime(saved.updatedAt)}.` : 'Your progress will save automatically to the local database.')
    }).catch(reason => { if (active) setLoadError(reason.message) })
    return () => { active = false }
  }, [repository])

  useEffect(() => {
    if (!application?.resume) { setResumeUrl(''); return }
    const url = URL.createObjectURL(application.resume)
    setResumeUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [application?.resume])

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
        setSaveMessage(`Saved to the local database at ${formatTime(snapshot.updatedAt)}.`)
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

  function updateResponse(key: keyof ApplicationResponses, value: string | string[]) {
    if (application) update({ responses: { ...application.responses, [key]: value } })
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!application) return
    const problem = fileError || validateApplication(application)
    if (problem) { setError(problem); return }
    setError('')
    setReviewing(true)
  }

  async function submit() {
    if (!application || busy) return
    setBusy(true)
    setError('')
    try {
      const submitted = await enqueue(() => repository.submit(application))
      dirty.current = false
      setApplication(submitted)
      setReviewing(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Submission failed. Your application has not been submitted. Try again.')
    } finally { setBusy(false) }
  }

  if (loadError) return <p role="alert" className="mt-8 rounded-lg border border-border p-5">{loadError} Reload this page to try again.</p>
  if (!application) return <p role="status" className="mt-8">Loading your application…</p>

  const submitted = application.status === 'submitted'
  const count = wordCount(application.responses.answer)

  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
        <h2 className="text-xl font-medium">{submitted ? 'Your application' : 'Your application · Draft'}</h2>
        <span className="rounded-md border border-border px-3 py-1 text-sm">{submitted ? 'Submitted' : 'In progress'}</span>
      </div>

      {submitted ? (
        <section aria-labelledby="receipt-title" className="mt-6 rounded-lg border border-border p-5 sm:p-6">
          <h3 id="receipt-title" tabIndex={-1} ref={receiptRef} className="text-xl font-medium">Application submitted</h3>
          <p className="mt-3 leading-relaxed text-muted-foreground">Your application is saved in the local database and is now locked. You cannot edit or resubmit it.</p>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="text-muted-foreground">Application ID</dt><dd className="break-all">{application.id}</dd></div>
            <div><dt className="text-muted-foreground">Submitted</dt><dd>{formatTime(application.submittedAt!)}</dd></div>
          </dl>
          <p className="mt-5 text-sm text-muted-foreground">In the live portal, a submission confirmation email will be sent to {application.responses.email}. This prototype saves your submission locally but does not send email yet.</p>
        </section>
      ) : <p role="status" aria-live="polite" className="mt-4 text-sm text-muted-foreground">{saveMessage}</p>}

      <p ref={errorRef} tabIndex={-1} role={error ? 'alert' : undefined} className={error ? 'mt-5 rounded-lg border border-primary p-4 text-sm' : 'sr-only'}>{error}</p>

      <form onSubmit={review} className="mt-8 space-y-10">
        {!submitted && <p className="text-sm text-muted-foreground">All fields are required. You can save an incomplete draft.</p>}
        <fieldset disabled={submitted || busy}>
          <legend className="mb-5 text-lg font-medium">Personal information</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            {fields.map(field => (
              <div key={field.key}>
                <label htmlFor={field.key} className="mb-2 block text-sm">{field.label}</label>
                <input id={field.key} name={field.key} type={field.type} autoComplete={field.autoComplete}
                  required value={application.responses[field.key]} maxLength={field.key === 'graduationYear' ? 4 : 200}
                  inputMode={field.key === 'graduationYear' ? 'numeric' : undefined}
                  pattern={field.key === 'graduationYear' ? '[0-9]{4}' : undefined}
                  onChange={event => updateResponse(field.key, event.target.value)} />
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset disabled={submitted || busy}>
          <legend className="mb-5 text-lg font-medium">Application</legend>
          <label htmlFor="answer" className="mb-2 block text-sm">Placeholder question</label>
          <textarea id="answer" name="answer" required rows={7} maxLength={15000} aria-describedby="word-count"
            aria-invalid={count > 200} value={application.responses.answer}
            onChange={event => updateResponse('answer', event.target.value)} />
          <p id="word-count" className={`mt-2 text-sm ${count > 200 ? 'text-primary' : 'text-muted-foreground'}`}>{count} / 200 words{count > 200 ? ' — shorten your answer before submitting.' : ''}</p>

          <label htmlFor="resume" className="mb-2 mt-6 block text-sm">Résumé</label>
          {!submitted && <input id="resume" name="resume" type="file" accept=".pdf,application/pdf" required={!application.resume}
            aria-describedby="resume-help resume-error" aria-invalid={Boolean(fileError)}
            onChange={event => {
              const file = event.target.files?.[0]
              if (!file) return
              if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > 5 * 1024 * 1024) {
                setFileError('Choose a nonempty PDF file up to 5 MB.'); event.target.value = ''; return
              }
              setFileError(''); update({ resume: file })
            }} />}
          <p id="resume-help" className="mt-2 text-sm text-muted-foreground">PDF, up to 5 MB. Your résumé is saved with your application in the local database.</p>
          <p id="resume-error" role={fileError ? 'alert' : undefined} className="mt-2 text-sm text-primary">{fileError}</p>
        </fieldset>
        {application.resume && resumeUrl && <p className="-mt-6 break-all text-sm">Saved résumé: <a href={resumeUrl} download={application.resume.name} className="underline underline-offset-4">{application.resume.name}</a></p>}

        <fieldset disabled={submitted || busy}>
          <legend className="mb-2 text-lg font-medium">Agreements</legend>
          <p className="mb-5 text-sm text-muted-foreground">Topic placeholders for this prototype. Final wording will be added later.</p>
          <div className="space-y-4">
            {agreementTopics.map((topic, index) => (
              <label key={topic} htmlFor={`agreement-${index}`} className="flex min-h-7 items-start gap-3 text-sm">
                <input id={`agreement-${index}`} type="checkbox" required checked={application.responses.agreements.includes(topic)}
                  onChange={event => updateResponse('agreements', event.target.checked ? [...application.responses.agreements, topic] : application.responses.agreements.filter(value => value !== topic))} />
                <span>{topic}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {!submitted && <div className="border-t border-border pt-6">
          <p className="mb-5 text-sm text-muted-foreground">Review your answers above. Once submitted, your application cannot be changed.</p>
          {reviewing ? <div className="rounded-lg border border-primary p-5">
            <h3 className="font-medium" tabIndex={-1} ref={reviewRef}>Ready to submit?</h3>
            <p className="mt-2 text-sm text-muted-foreground">This saves and locks your responses and résumé in the local database.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={() => void submit()} className="portal-primary">{busy ? 'Submitting…' : 'Confirm submission'}</button>
              <button type="button" disabled={busy} onClick={() => setReviewing(false)} className="portal-secondary">Keep editing</button>
            </div>
          </div> : <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="portal-primary">Review and submit</button>
            <button type="button" disabled={busy} className="portal-secondary" onClick={() => void save(application)}>Save progress</button>
            <span aria-hidden="true" className="self-center text-sm text-muted-foreground">{saveMessage}</span>
          </div>}
        </div>}
      </form>
    </div>
  )
}