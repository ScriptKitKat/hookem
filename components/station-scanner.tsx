'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ScanLine } from 'lucide-react'
import { QrScanner } from '@/components/qr-scanner'
import { StationAttendeesDialog } from '@/components/station-attendees-dialog'
import { recordStationCheckIn } from '@/app/staff/scan/actions'
import { formatStationWindow, groupStationsByDay, scanResultMessage, stationTypeNames, type StationTotal } from '@/lib/stations'
import type { QrScanResult } from '@/lib/user-qr'

export function StationScanner({ stations }: { stations: StationTotal[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const selected = stations.find((station) => station.id === selectedId) ?? null
  const viewing = stations.find((station) => station.id === viewingId) ?? null

  async function scan(value: string): Promise<QrScanResult> {
    if (!selected) return { error: 'Choose a station first.' }
    const response = await recordStationCheckIn(selected.id, value)
    if (response.error || !response.result) return { error: response.error ?? 'The scan could not be saved.' }
    return scanResultMessage(response.result)
  }

  if (stations.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed text-muted-foreground">
        No stations yet. Add the arrival, meal and session stations in Supabase, then refresh this page. The steps are in docs/stations.md.
      </p>
    )
  }

  return (
    <>
      <nav aria-label="Station tools" className="mb-10 flex flex-wrap gap-3 text-xs">
        <Link href="/staff/stations" className="rounded-full border border-border px-4 py-2 text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Manage stations</Link>
        <a href="/staff/export?station=all" download className="rounded-full border border-border px-4 py-2 text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Download all check-ins (CSV)</a>
      </nav>

      <div className="space-y-10">
        {groupStationsByDay(stations).map((day) => (
          <fieldset key={day.key}>
            <legend className="mb-4 text-xs uppercase tracking-[0.2em] text-muted-foreground">{day.label}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {day.items.map((station) => (
                <div key={station.id} className="flex flex-col gap-2">
                  <label className="cursor-pointer">
                    <input
                      type="radio"
                      name="station"
                      value={station.id}
                      checked={selectedId === station.id}
                      onChange={() => setSelectedId(station.id)}
                      className="peer sr-only"
                    />
                    <span className="block rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/60 peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-primary">
                      <span className="block text-xs uppercase tracking-[0.2em] text-primary">{stationTypeNames[station.type]}</span>
                      <span className="mt-2 block text-lg font-medium tracking-tight">{station.name}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">{formatStationWindow(station.startsAt, station.endsAt)}</span>
                      <span className="mt-4 block text-sm text-muted-foreground">
                        <span className="text-2xl font-medium text-foreground">{station.total}</span> checked in
                      </span>
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setViewingId(station.id)}
                    className="self-start rounded-full border border-border px-4 py-2 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    See who’s checked in
                  </button>
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="sticky bottom-4 mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background/90 p-4 backdrop-blur-md">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {selected ? <>Active station: <span className="text-foreground">{selected.name}</span></> : 'Choose a station to start scanning.'}
        </p>
        <button
          type="button"
          disabled={!selected}
          onClick={() => setScanning(true)}
          className="flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:opacity-50"
        >
          <ScanLine className="size-4" aria-hidden="true" />
          Scan badges
        </button>
      </div>

      {scanning && selected && (
        <QrScanner
          key={selected.id}
          title={selected.name}
          description={selected.type === 'meal'
            ? 'Scan the hacker’s My QR pass. Check that the name on screen matches the person in front of you before serving.'
            : 'Scan the hacker’s My QR pass to record them at this station.'}
          onScan={scan}
          onClose={() => setScanning(false)}
        />
      )}

      {viewing && <StationAttendeesDialog key={viewing.id} station={viewing} onClose={() => setViewingId(null)} />}
    </>
  )
}
