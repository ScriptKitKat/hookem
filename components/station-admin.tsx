'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { deleteStation, saveStation } from '@/app/staff/stations/actions'
import {
  formatStationWindow, groupStationsByDay, stationTypeNames, stationTypes, toAustinInput, validateStationForm,
  type StationTotal, type StationType,
} from '@/lib/stations'

const fieldClass = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm'

function StationFormDialog({ station, onClose }: { station: StationTotal | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [type, setType] = useState<StationType>(station?.type ?? 'session')
  const [name, setName] = useState(station?.name ?? '')
  const [startsLocal, setStartsLocal] = useState(station ? toAustinInput(station.startsAt) : '')
  const [endsLocal, setEndsLocal] = useState(station ? toAustinInput(station.endsAt) : '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = { id: station?.id, type, name, startsLocal, endsLocal }
    const problem = validateStationForm(values)
    if (problem) { setError(problem); return }
    setSaving(true)
    setError(null)
    try {
      const response = await saveStation(values)
      if (response.error) setError(response.error)
      else onClose()
    } catch {
      setError('The station could not be saved. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="station-form-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="fixed inset-0 m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={submit} className="p-6 md:p-8" onClick={(event) => event.stopPropagation()} noValidate>
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 id="station-form-title" className="text-2xl font-medium tracking-tight">{station ? 'Edit station' : 'Add a station'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="station-type" className="mb-1.5 block text-sm font-medium">Type</label>
            <select id="station-type" value={type} onChange={(event) => setType(event.target.value as StationType)} className={fieldClass}>
              {stationTypes.map((value) => <option key={value} value={value}>{stationTypeNames[value]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="station-name" className="mb-1.5 block text-sm font-medium">Name</label>
            <input id="station-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} autoComplete="off" required className={fieldClass} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="station-start" className="mb-1.5 block text-sm font-medium">Starts</label>
              <input id="station-start" type="datetime-local" value={startsLocal} onChange={(event) => setStartsLocal(event.target.value)} required className={fieldClass} />
            </div>
            <div>
              <label htmlFor="station-end" className="mb-1.5 block text-sm font-medium">Ends</label>
              <input id="station-end" type="datetime-local" value={endsLocal} onChange={(event) => setEndsLocal(event.target.value)} required className={fieldClass} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Times are Austin time, whatever time zone this computer is in. Scanning works at any time; the window is for display.</p>
        </div>

        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" disabled={saving} className="rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:opacity-50">
            {saving ? 'Saving…' : 'Save station'}
          </button>
          <button type="button" onClick={onClose} className="rounded-full border border-border px-5 py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">Cancel</button>
        </div>
      </form>
    </dialog>
  )
}

export function StationAdmin({ stations }: { stations: StationTotal[] }) {
  const [editing, setEditing] = useState<StationTotal | 'new' | null>(null)
  const [status, setStatus] = useState<{ text: string; isError: boolean } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function remove(station: StationTotal) {
    const warning = station.total > 0
      ? `Delete "${station.name}"? It has ${station.total} check-in${station.total === 1 ? '' : 's'}, and they will be deleted with it. This cannot be undone. Download the CSV first if you need a record.`
      : `Delete "${station.name}"? This cannot be undone.`
    if (!window.confirm(warning)) return
    setBusyId(station.id)
    setStatus(null)
    try {
      const response = await deleteStation(station.id, station.total > 0)
      setStatus(response.error ? { text: response.error, isError: true } : { text: `Deleted ${station.name}.`, isError: false })
    } catch {
      setStatus({ text: 'The station could not be deleted. Try again.', isError: true })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => setEditing('new')}
          className="flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add station
        </button>
        <p role="status" className={`text-sm ${status?.isError ? 'text-destructive' : 'text-muted-foreground'}`}>{status?.text ?? ''}</p>
      </div>

      {stations.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">No stations yet. Add the first one.</p>
      ) : (
        <div className="space-y-10">
          {groupStationsByDay(stations).map((day) => (
            <section key={day.key} aria-label={day.label}>
              <h2 className="mb-4 text-xs uppercase tracking-[0.2em] text-muted-foreground">{day.label}</h2>
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {day.items.map((station) => (
                  <li key={station.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs uppercase tracking-[0.2em] text-primary">{stationTypeNames[station.type]}</p>
                      <p className="mt-1 text-lg font-medium tracking-tight">{station.name}</p>
                      <p className="text-xs text-muted-foreground">{formatStationWindow(station.startsAt, station.endsAt)} · {station.total} checked in</p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button type="button" onClick={() => setEditing(station)} aria-label={`Edit ${station.name}`} className="rounded-full border border-border px-4 py-2 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Edit</button>
                      <a href={`/staff/export?station=${station.id}`} download aria-label={`Download CSV for ${station.name}`} className="rounded-full border border-border px-4 py-2 transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Download CSV</a>
                      <button type="button" disabled={busyId !== null} onClick={() => void remove(station)} aria-label={`Delete ${station.name}`} className="rounded-full border border-destructive/40 px-4 py-2 text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive disabled:opacity-50">
                        {busyId === station.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing && <StationFormDialog key={editing === 'new' ? 'new' : editing.id} station={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}
