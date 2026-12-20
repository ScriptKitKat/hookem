'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { AnnouncementEditor } from '@/components/announcement-editor'
import { CalendarDays, Check, MapPin, ScanLine } from 'lucide-react'
import type { Announcement, EventAnnouncement, CheckIns } from '@/lib/announcements'
import { recordEventAttendance, deleteAnnouncement } from '@/app/announcements/actions'
import { QrScanner } from '@/components/qr-scanner'
import type { QrScanResult } from '@/lib/user-qr'

type Filter = 'all' | 'update' | 'event'

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All announcements' },
  { value: 'event', label: 'Events' },
  { value: 'update', label: 'Updates' },
]

function publishedDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago',
  }).format(new Date(`${value}T12:00:00-05:00`))
}

export function AnnouncementsFeed({ announcements, initialCheckIns, signedIn, canManage }: {
  announcements: Announcement[]; initialCheckIns: CheckIns; signedIn: boolean; canManage: boolean
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const checkIns = initialCheckIns
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<EventAnnouncement | null>(null)

  async function scanAttendee(value: string): Promise<QrScanResult> {
    if (!selectedEvent) return { error: 'Select an event first.' }
    const result = await recordEventAttendance(selectedEvent.id, value)
    if (result.error || !result.attendance) return { error: result.error ?? 'Attendance could not be saved.' }
    const { displayName, alreadyPresent } = result.attendance
    return { message: `${displayName}: ${alreadyPresent ? 'already marked present for' : 'marked present for'} ${selectedEvent.title}.` }
  }

  function remove(announcement: Announcement) {
    if (!window.confirm(`Delete "${announcement.title}" and all its check-ins? This cannot be undone.`)) return
    startTransition(async () => {
      try { setError(await deleteAnnouncement(announcement.id)) }
      catch { setError('The announcement could not be deleted. Try again.') }
    })
  }

  const visible = announcements
    .filter((announcement) => filter === 'all' || announcement.type === filter)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))

  return (
    <>
      {canManage && <div className="mb-6"><button type="button" onClick={() => setEditing('new')} className="rounded-full bg-foreground px-5 py-3 text-sm text-background">New announcement</button></div>}
      {editing && <AnnouncementEditor key={editing === 'new' ? 'new' : editing.id} announcement={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter announcements">
        {filters.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-full border px-4 py-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${filter === value ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:border-primary hover:text-foreground'}`}>
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-6 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}

      <div className="space-y-5" aria-live="polite" aria-relevant="additions removals">
        {visible.length === 0 && <p className="py-12 text-sm text-muted-foreground">No announcements here yet. Check back soon.</p>}
        {visible.map((announcement) => {
          const attendance = Object.hasOwn(checkIns, announcement.id) ? checkIns[announcement.id] : undefined
          return (
            <article key={announcement.id} className="rounded-2xl border border-border bg-card p-6 md:p-8" aria-labelledby={`title-${announcement.id}`}>
              <div className="mb-5 flex flex-wrap items-center gap-3 text-xs">
                <span className={`rounded-full px-3 py-1 ${announcement.type === 'event' ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground'}`}>
                  {announcement.type === 'event' ? 'Event' : 'Update'}
                </span>
                <time dateTime={announcement.publishedAt} className="ml-auto text-muted-foreground">{publishedDate(announcement.publishedAt)}</time>
              </div>
              {canManage && <div className="mb-4 flex gap-4 text-sm"><button type="button" onClick={() => setEditing(announcement)} className="underline">Edit</button><button type="button" disabled={pending} onClick={() => remove(announcement)} className="text-destructive underline disabled:opacity-50">Delete</button></div>}
              <h2 id={`title-${announcement.id}`} className="text-2xl font-medium tracking-tight md:text-3xl">{announcement.title}</h2>
              <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-muted-foreground md:text-base">{announcement.body}</p>

              {announcement.type === 'event' && (
                <>
                  <div className="mt-6 flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-6">
                    <span className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-primary" aria-hidden="true" />{announcement.when}</span>
                    <span className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />{announcement.location}</span>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-border pt-6">
                    {canManage && <button type="button" onClick={() => setSelectedEvent(announcement)} className="flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"><ScanLine className="size-4" aria-hidden="true" />Scan attendee passes</button>}
                    {!canManage && (attendance?.source === 'organizer_scan' ? (
                      <div role="status" className="flex items-center gap-2 text-sm text-primary"><Check className="size-4" aria-hidden="true" />Marked present by an organizer</div>
                    ) : !signedIn ? (
                      <Link href="/login?next=/my-qr" className="text-sm underline underline-offset-4">Sign in for your QR pass</Link>
                    ) : (
                      <div className="text-sm text-muted-foreground">{attendance ? 'Previous self-check-in saved. Show your pass to an organizer to confirm attendance.' : 'Show your QR pass to an organizer at this event.'} <Link href="/my-qr" className="text-foreground underline underline-offset-4">My QR pass</Link></div>
                    ))}

                  </div>
                </>
              )}
            </article>
          )
        })}
      </div>

      {canManage && selectedEvent && <QrScanner title={selectedEvent.title} description="Scan an attendee’s personal QR pass to mark them present for this event." onScan={scanAttendee} onClose={() => setSelectedEvent(null)} />}
    </>
  )
}
