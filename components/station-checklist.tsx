import { Check } from 'lucide-react'
import { AutoRefresh } from '@/components/auto-refresh'
import {
  engagementCount, formatCheckInTime, formatStationWindow, groupStations, stationTypeLabels,
  type Station,
} from '@/lib/stations'

/** The attendee's own progress. `checkedIn` maps station id to the time they were scanned. */
export function StationChecklist({ stations, checkedIn }: { stations: Station[]; checkedIn: Record<string, string> }) {
  const done = new Set(Object.keys(checkedIn))
  const sessions = stations.filter((station) => station.type === 'session').length
  const attended = engagementCount(stations, done)

  return (
    <section aria-labelledby="my-checkins-heading" className="mt-10">
      <AutoRefresh />
      <h2 id="my-checkins-heading" className="text-2xl font-medium tracking-tight">My check-ins</h2>
      {sessions > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          Sessions attended: <span className="font-medium text-foreground">{attended}</span> of {sessions}
        </p>
      )}
      <div className="mt-6 space-y-8">
        {groupStations(stations).map(({ type, items }) => (
          <div key={type}>
            <h3 className="mb-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">{stationTypeLabels[type]}</h3>
            <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
              {items.map((station) => {
                const scannedAt = Object.hasOwn(checkedIn, station.id) ? checkedIn[station.id] : undefined
                return (
                  <li key={station.id} className="flex items-center gap-4 p-4">
                    <span
                      aria-hidden="true"
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full border ${scannedAt ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400' : 'border-border text-transparent'}`}
                    >
                      <Check className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium">{station.name}</p>
                      <p className="text-xs text-muted-foreground">{formatStationWindow(station.startsAt, station.endsAt)}</p>
                    </div>
                    <p className={`ml-auto shrink-0 text-xs ${scannedAt ? 'text-emerald-400' : 'text-muted-foreground'}`}>
                      {scannedAt ? `Done at ${formatCheckInTime(scannedAt)}` : 'Not yet'}
                    </p>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
