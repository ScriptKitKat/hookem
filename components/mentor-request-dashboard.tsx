'use client'

import { useActionState, useState } from 'react'
import {
  rateMentorRequest,
  submitMentorRequest,
  updateMentorRequest,
} from '@/app/actions/mentor-requests'
import {
  formatMentorTime,
  mentorStatusLabels,
  mentorTopicLabel,
  mentorTopics,
  type HackerMentorRequest,
  type MentorLocationKind,
  type MentorTopic,
} from '@/lib/mentor-requests'

const panel = 'rounded-2xl border border-border bg-card p-5 sm:p-7'
const input = 'mt-2 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
const primaryButton = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60'
const secondaryButton = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60'

function RequestForm() {
  const [state, action, pending] = useActionState(submitMentorRequest, {})
  const [topics, setTopics] = useState<MentorTopic[]>([])
  const [description, setDescription] = useState('')
  const [locationKind, setLocationKind] = useState<MentorLocationKind>('table')
  const [location, setLocation] = useState('')

  return (
    <form action={action} className={panel} aria-labelledby="new-request-title">
      <h2 id="new-request-title" className="text-xl font-semibold">Request help</h2>
      <fieldset className="mt-5" disabled={pending}>
        <legend className="text-sm font-medium">Topics <span className="font-normal text-muted-foreground">(up to 3)</span></legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {mentorTopics.map(({ value, label }) => {
            const selected = topics.includes(value)
            return (
              <label key={value} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-checked:border-primary has-disabled:cursor-not-allowed has-disabled:opacity-55">
                <input
                  type="checkbox"
                  name="topics"
                  value={value}
                  checked={selected}
                  disabled={!selected && topics.length === 3}
                  className="size-4 accent-primary"
                  onChange={(event) => {
                    const checked = event.target.checked
                    setTopics((current) => checked ? [...current, value] : current.filter((topic) => topic !== value))
                  }}
                />
                {label}
              </label>
            )
          })}
        </div>
      </fieldset>

      <label className="mt-5 block text-sm font-medium">
        What are you stuck on?
        <textarea
          name="description"
          required
          maxLength={500}
          rows={4}
          className={input}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      <div className="mt-5 grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <label className="block text-sm font-medium">
          Where to find you
          <select
            name="locationKind"
            className={input}
            value={locationKind}
            onChange={(event) => {
              setLocationKind(event.target.value === 'link' ? 'link' : 'table')
              setLocation('')
            }}
          >
            <option value="table">Table number</option>
            <option value="link">Team link</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          {locationKind === 'table' ? 'Table number' : 'Team link'}
          <input
            name="location"
            type={locationKind === 'table' ? 'text' : 'url'}
            className={input}
            maxLength={locationKind === 'table' ? 40 : 500}
            placeholder={locationKind === 'table' ? 'e.g. B12' : 'https://'}
            required
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          />
        </label>
      </div>

      {state.error && <p role="alert" className="mt-4 text-sm text-foreground">{state.error}</p>}
      <button type="submit" className={`${primaryButton} mt-6`} disabled={pending}>
        {pending ? 'Submitting…' : 'Join the queue'}
      </button>
    </form>
  )
}

function RequestRating({ requestId }: { requestId: string }) {
  const [state, action, pending] = useActionState(rateMentorRequest, {})

  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="requestId" value={requestId} />
      <fieldset disabled={pending}>
        <legend className="text-sm font-medium">How helpful was your mentor? <span className="font-normal text-muted-foreground">(optional)</span></legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((score) => (
            <button key={score} type="submit" name="rating" value={score} aria-label={`${score} out of 5`} className={secondaryButton}>
              {score}
            </button>
          ))}
        </div>
      </fieldset>
      {state.error && <p role="alert" className="mt-2 text-sm">{state.error}</p>}
    </form>
  )
}

function RequestCard({ request }: { request: HackerMentorRequest }) {
  const [state, action, pending] = useActionState(updateMentorRequest, {})
  const active = request.status === 'open' || request.status === 'claimed'

  return (
    <article className={panel}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className={`text-lg font-semibold ${active ? 'text-primary' : 'text-foreground'}`} aria-live="polite">
          {mentorStatusLabels[request.status]}
        </h3>
        <time className="text-xs text-muted-foreground" dateTime={request.created_at}>{formatMentorTime(request.created_at)}</time>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{request.topic_tags.map(mentorTopicLabel).join(' · ')}</p>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm">{request.description}</p>
      {active && (
        <p className="mt-3 break-all text-sm text-muted-foreground">
          {request.location_kind === 'table' ? 'Table ' : ''}{request.location}
        </p>
      )}
      {request.mentor_name && request.claimed_at && (
        <p className="mt-3 break-words text-sm">
          Claimed by <span className="font-semibold">{request.mentor_name}</span> at {formatMentorTime(request.claimed_at)}
        </p>
      )}
      {request.resolved_at && <p className="mt-3 text-sm text-muted-foreground">Resolved {formatMentorTime(request.resolved_at)}</p>}
      {request.cancelled_at && <p className="mt-3 text-sm text-muted-foreground">Cancelled {formatMentorTime(request.cancelled_at)}</p>}
      {request.status === 'resolved' && (
        request.rating === null
          ? <RequestRating requestId={request.id} />
          : <p className="mt-4 text-sm text-muted-foreground">You rated this request {request.rating} out of 5.</p>
      )}
      {active && (
        <form action={action} className="mt-5">
          <input type="hidden" name="requestId" value={request.id} />
          <button type="submit" name="intent" value="cancel" disabled={pending} className={secondaryButton}>
            {pending ? 'Cancelling…' : 'Cancel request'}
          </button>
          {state.error && <p role="alert" className="mt-2 text-sm">{state.error}</p>}
        </form>
      )}
    </article>
  )
}

export function MentorRequestDashboard({ requests }: { requests: HackerMentorRequest[] }) {
  const active = requests.find((request) => request.status === 'open' || request.status === 'claimed')
  const latest = requests[0]
  const featured = active ?? (latest?.status === 'resolved' && latest.rating === null ? latest : undefined)
  const past = requests.filter((request) => request.id !== featured?.id)

  return (
    <div className="space-y-7">
      {featured && <RequestCard key={featured.id} request={featured} />}
      {!active && <RequestForm />}
      {past.length > 0 && (
        <section aria-labelledby="past-mentor-requests">
          <h2 id="past-mentor-requests" className="mb-3 text-xl font-semibold">Past requests</h2>
          <div className="space-y-3">
            {past.map((request) => <RequestCard key={request.id} request={request} />)}
          </div>
        </section>
      )}
    </div>
  )
}
