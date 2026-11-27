'use client'

import { useActionState, useState } from 'react'
import { saveMentorProfile, updateMentorRequest } from '@/app/actions/mentor-requests'
import {
  formatMentorTime,
  mentorTeamLink,
  mentorTopicLabel,
  mentorTopics,
  type ClaimedMentorRequest,
  type MentorProfile,
  type MentorQueue,
  type MentorQueueRequest,
  type MentorTopic,
} from '@/lib/mentor-requests'

const panel = 'rounded-2xl border border-border bg-card p-5'
const button = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-input px-4 py-2 text-sm font-semibold hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60'
const primaryButton = `${button} border-primary bg-primary text-primary-foreground`

function ProfileForm({ profile, suggestedName }: { profile: MentorProfile | null; suggestedName: string }) {
  const [state, action, pending] = useActionState(saveMentorProfile, {})
  const [name, setName] = useState(profile?.display_name ?? suggestedName)
  const [skills, setSkills] = useState<MentorTopic[]>(profile?.skill_tags ?? [])
  const [available, setAvailable] = useState(profile?.available ?? false)

  return (
    <form action={action} className={panel} aria-labelledby="mentor-profile">
      <h2 id="mentor-profile" className="text-lg font-semibold">Mentor profile</h2>
      <label className="mt-4 block text-sm font-medium">
        Display name
        <input
          name="displayName"
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
      </label>
      <fieldset className="mt-4" disabled={pending}>
        <legend className="text-sm font-medium">Skills</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {mentorTopics.map(({ value, label }) => (
            <label key={value} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-checked:border-primary">
              <input
                type="checkbox"
                name="skills"
                value={value}
                checked={skills.includes(value)}
                className="size-4 accent-primary"
                onChange={(event) => {
                  const checked = event.target.checked
                  setSkills((current) => checked ? [...current, value] : current.filter((skill) => skill !== value))
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-5 flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="available"
          checked={available}
          onChange={(event) => setAvailable(event.target.checked)}
          className="size-4 accent-primary"
        />
        Available to claim requests
      </label>
      {state.error && <p role="alert" className="mt-3 text-sm">{state.error}</p>}
      {state.message && <p role="status" className="mt-3 text-sm text-muted-foreground">{state.message}</p>}
      <button type="submit" disabled={pending} className={`${button} mt-4 w-full`}>
        {pending ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  )
}

function RequestDetails({ request }: { request: MentorQueueRequest }) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-semibold text-primary">{request.topic_tags.map(mentorTopicLabel).join(' · ')}</p>
        <time dateTime={request.created_at} className="text-xs text-muted-foreground">{formatMentorTime(request.created_at)}</time>
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm">{request.description}</p>
    </>
  )
}

function RequestLocation({ request }: { request: ClaimedMentorRequest }) {
  if (request.location_kind === 'table') return <p className="mt-3 break-words text-sm font-medium">Table {request.location}</p>
  const link = mentorTeamLink(request.location)
  return (
    <p className="mt-3 break-all text-sm">
      {link
        ? <a href={link} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">Open team link</a>
        : request.location}
    </p>
  )
}

export function MentorQueuePanel({ queue, suggestedName }: { queue: MentorQueue; suggestedName: string }) {
  const [state, action, pending] = useActionState(updateMentorRequest, {})
  const [showAll, setShowAll] = useState(false)
  const { profile, open_requests: openRequests, claimed_requests: claimedRequests } = queue
  const visibleRequests = showAll || !profile
    ? openRequests
    : openRequests.filter((request) => request.topic_tags.some((tag) => profile.skill_tags.includes(tag)))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <aside className="lg:col-start-2 lg:row-start-1">
        <ProfileForm profile={profile} suggestedName={suggestedName} />
      </aside>
      <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-1">
        {state.error && <p role="alert" className="rounded-lg border border-primary px-4 py-3 text-sm">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-primary">{state.message}</p>}

        <section aria-labelledby="my-claimed-requests">
          <h2 id="my-claimed-requests" className="mb-3 text-xl font-semibold">My claimed requests</h2>
          {claimedRequests.length === 0 && <p className="text-sm text-muted-foreground">You haven’t claimed any requests.</p>}
          <div className="space-y-3">
            {claimedRequests.map((request) => (
              <article key={request.id} className={panel}>
                <RequestDetails request={request} />
                <RequestLocation request={request} />
                <p className="mt-2 text-xs text-muted-foreground">Claimed {formatMentorTime(request.claimed_at)}</p>
                <form action={action} className="mt-4 flex flex-wrap gap-2">
                  <input type="hidden" name="requestId" value={request.id} />
                  <button type="submit" name="intent" value="resolve" disabled={pending} className={primaryButton}>Mark resolved</button>
                  <button type="submit" name="intent" value="release" disabled={pending} className={button}>Return to queue</button>
                </form>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="open-mentor-requests" aria-busy={pending}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="open-mentor-requests" className="text-xl font-semibold">Open requests</h2>
            {profile && (
              <div role="group" aria-label="Filter by skills" className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={!showAll} onClick={() => setShowAll(false)} className={`${button} aria-pressed:border-primary aria-pressed:text-primary`}>My skills</button>
                <button type="button" aria-pressed={showAll} onClick={() => setShowAll(true)} className={`${button} aria-pressed:border-primary aria-pressed:text-primary`}>All requests</button>
              </div>
            )}
          </div>
          {!profile?.available && <p className="mb-3 text-sm text-muted-foreground">Save your profile as available to claim requests.</p>}
          {visibleRequests.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {openRequests.length === 0 ? 'The queue is empty.' : 'No open requests match your skills. Check All requests.'}
            </p>
          )}
          <div className="space-y-3">
            {visibleRequests.map((request) => (
              <article key={request.id} className={panel}>
                <RequestDetails request={request} />
                <form action={action} className="mt-4">
                  <input type="hidden" name="requestId" value={request.id} />
                  <button type="submit" name="intent" value="claim" disabled={pending || !profile?.available} className={primaryButton}>Claim</button>
                </form>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
