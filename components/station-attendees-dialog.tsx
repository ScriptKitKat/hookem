'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { listStationCheckIns, removeStationCheckIn } from '@/app/staff/scan/actions'
import { formatCheckInTime, type StationAttendee, type StationTotal } from '@/lib/stations'

/** Who is checked in at one station, with an Unmark button for scans made by mistake. */
export function StationAttendeesDialog({ station, onClose }: { station: StationTotal; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [attendees, setAttendees] = useState<StationAttendee[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [filter, setFilter] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [status, setStatus] = useState<{ text: string; isError: boolean } | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  useEffect(() => {
    let cancelled = false
    setAttendees(null)
    setLoadError(null)
    listStationCheckIns(station.id)
      .then((response) => {
        if (cancelled) return
        if (response.error) setLoadError(response.error)
        else if (response.attendees) setAttendees(response.attendees)
      })
      .catch(() => { if (!cancelled) setLoadError('Check-ins could not be loaded. Try again.') })
    return () => { cancelled = true }
  }, [station.id, reload])

  const visible = useMemo(() => {
    const needle = filter.trim().toLowerCase()
    if (!attendees || !needle) return attendees ?? []
    return attendees.filter((a) => a.name.toLowerCase().includes(needle) || (a.email ?? '').toLowerCase().includes(needle))
  }, [attendees, filter])

  async function unmark(attendee: StationAttendee) {
    if (!window.confirm(`Unmark ${attendee.name} for ${station.name}? They will show as not checked in, including on their own page.`)) return
    setBusyId(attendee.userId)
    setStatus(null)
    try {
      const response = await removeStationCheckIn(station.id, attendee.userId)
      if (response.error) {
        setStatus({ text: response.error, isError: true })
      } else {
        setAttendees((list) => list?.filter((a) => a.userId !== attendee.userId) ?? null)
        setStatus({ text: response.removed ? `Unmarked ${attendee.name}.` : `${attendee.name} was already unmarked.`, isError: false })
      }
    } catch {
      setStatus({ text: 'The check-in could not be removed. Try again.', isError: true })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="station-attendees-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="fixed inset-0 m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 md:p-8" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-primary">Checked in</p>
            <h2 id="station-attendees-title" className="text-2xl font-medium tracking-tight">{station.name}</h2>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close check-ins" className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <p role="status" className={`mb-3 min-h-5 text-sm ${status?.isError ? 'text-destructive' : 'text-muted-foreground'}`}>{status?.text ?? ''}</p>

        {loadError ? (
          <div role="alert" className="text-sm text-destructive">
            {loadError}{' '}
            <button type="button" onClick={() => setReload((n) => n + 1)} className="underline">Retry</button>
          </div>
        ) : attendees === null ? (
          <p className="text-sm text-muted-foreground">Loading check-ins…</p>
        ) : attendees.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody has been checked in here yet.</p>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{attendees.length} checked in</p>
              <a href={`/staff/export?station=${station.id}`} download className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">Download CSV</a>
            </div>
            <label htmlFor="station-attendee-filter" className="sr-only">Filter by name or email</label>
            <input
              id="station-attendee-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter by name or email"
              autoComplete="off"
              className="mb-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            {visible.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">No one matches that filter.</p>
            ) : (
              <ul className="divide-y divide-border">
                {visible.map((attendee) => (
                  <li key={attendee.userId} className="flex items-center gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{attendee.name}</p>
                      {attendee.email && attendee.email !== attendee.name && <p className="truncate text-xs text-muted-foreground">{attendee.email}</p>}
                      <p className="text-xs text-muted-foreground">
                        Scanned at {formatCheckInTime(attendee.scannedAt)}{attendee.scannedBy ? ` by ${attendee.scannedBy}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void unmark(attendee)}
                      aria-label={`Unmark ${attendee.name}`}
                      className="ml-auto shrink-0 rounded-full border border-destructive/40 px-4 py-2 text-xs text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive disabled:opacity-50"
                    >
                      {busyId === attendee.userId ? 'Unmarking…' : 'Unmark'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}
