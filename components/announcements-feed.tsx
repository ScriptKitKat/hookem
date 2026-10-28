'use client'

import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Check, MapPin, ScanLine } from 'lucide-react'
import type { Announcement, EventAnnouncement } from '@/lib/announcements'
import { CHECK_IN_STORAGE_KEY, checkInToEvent, readCheckIns, type CheckIns } from '@/lib/event-check-ins'
import { EventCheckIn } from '@/components/event-check-in'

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

export function AnnouncementsFeed({ announcements }: { announcements: Announcement[] }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [checkIns, setCheckIns] = useState<CheckIns>({})
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<EventAnnouncement | null>(null)

  useEffect(() => {
    function loadCheckIns() {
      try {
        setCheckIns(readCheckIns(window.localStorage))
        setStorageError(null)
      } catch {
        setStorageError('This browser cannot save check-ins. Allow site storage or try another browser.')
      }
      setReady(true)
    }

    loadCheckIns()
    function onStorage(event: StorageEvent) {
      if (event.key === CHECK_IN_STORAGE_KEY || event.key === null) loadCheckIns()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const saveCheckIn = useCallback((event: EventAnnouncement, value: string): string | null => {
    try {
      const next = checkInToEvent(window.localStorage, event, value)
      if (!next) return 'That code does not match this event. Try the QR code for this event.'
      setCheckIns(next)
      setStorageError(null)
      return null
    } catch {
      const message = 'Your check-in could not be saved. Allow site storage, then try again.'
      setStorageError(message)
      return message
    }
  }, [])

  const visible = announcements
    .filter((announcement) => filter === 'all' || announcement.type === filter)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))

  return (
    <>
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter announcements">
        {filters.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-full border px-4 py-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${filter === value ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:border-primary hover:text-foreground'}`}>
            {label}
          </button>
        ))}
      </div>

      {storageError && <p role="alert" className="mb-6 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{storageError}</p>}

      <div className="space-y-5" aria-live="polite" aria-relevant="additions removals">
        {visible.length === 0 && <p className="py-12 text-sm text-muted-foreground">No announcements here yet. Check back soon.</p>}
        {visible.map((announcement) => {
          const checkedInAt = Object.hasOwn(checkIns, announcement.id) ? checkIns[announcement.id] : undefined
          return (
            <article key={announcement.id} className="rounded-2xl border border-border bg-card p-6 md:p-8" aria-labelledby={`title-${announcement.id}`}>
              <div className="mb-5 flex flex-wrap items-center gap-3 text-xs">
                <span className={`rounded-full px-3 py-1 ${announcement.type === 'event' ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground'}`}>
                  {announcement.type === 'event' ? 'Event' : 'Update'}
                </span>
                {announcement.type === 'event' && announcement.demo && <span className="text-muted-foreground">Example event</span>}
                <time dateTime={announcement.publishedAt} className="ml-auto text-muted-foreground">{publishedDate(announcement.publishedAt)}</time>
              </div>
              <h2 id={`title-${announcement.id}`} className="text-2xl font-medium tracking-tight md:text-3xl">{announcement.title}</h2>
              <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-muted-foreground md:text-base">{announcement.body}</p>

              {announcement.type === 'event' && (
                <>
                  <div className="mt-6 flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-6">
                    <span className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-primary" aria-hidden="true" />{announcement.when}</span>
                    <span className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />{announcement.location}</span>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-border pt-6">
                    {checkedInAt ? (
                      <div role="status" className="flex items-center gap-2 text-sm text-primary"><Check className="size-4" aria-hidden="true" />Checked in <span className="text-xs text-muted-foreground">· saved on this browser</span></div>
                    ) : (
                      <button type="button" disabled={!ready} onClick={() => setSelectedEvent(announcement)} className="flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:opacity-50">
                        <ScanLine className="size-4" aria-hidden="true" />Scan to check in
                      </button>
                    )}
                    {announcement.demo && (
                      <details className="min-w-0 text-xs text-muted-foreground">
                        <summary className="w-fit cursor-pointer rounded-sm py-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">Try the demo code</summary>
                        <p className="mt-3 max-w-sm leading-relaxed">Create a QR code with this exact text and scan it from another screen, or enter it in the check-in window:</p>
                        <code className="mt-2 block break-all text-primary">{announcement.expectedQrValue}</code>
                      </details>
                    )}
                  </div>
                </>
              )}
            </article>
          )
        })}
      </div>

      {selectedEvent && <EventCheckIn event={selectedEvent} onCheckIn={saveCheckIn} onClose={() => setSelectedEvent(null)} />}
    </>
  )
}
