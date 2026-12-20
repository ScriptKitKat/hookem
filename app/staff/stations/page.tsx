import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BrandMenu } from '@/components/brand-menu'
import { StationAdmin } from '@/components/station-admin'
import { createClient } from '@/lib/supabase/server'
import { formatDayTime, isStaffRole, isStationType, type StationRemoval, type StationTotal } from '@/lib/stations'

export const metadata = { title: "Manage stations | Hook 'Em Hacks" }
export const dynamic = 'force-dynamic'

type TotalRow = { station_id: string; station_name: string; station_type: string; window_start: string; window_end: string; total: number | string }
type LogRow = { log_removed_at: string; log_station_name: string; log_user_name: string; log_user_email: string | null; log_scanned_at: string; log_removed_by: string | null }

export default async function ManageStationsPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/staff/stations')
  if (!isStaffRole(user.app_metadata.role)) redirect('/announcements')

  let stations: StationTotal[] = []
  let removals: StationRemoval[] = []
  let loadError: string | null = null
  try {
    const [totals, log] = await Promise.all([client.rpc('station_totals'), client.rpc('station_unmark_log', { p_limit: 50 })])
    if (totals.error) throw totals.error
    stations = ((totals.data ?? []) as TotalRow[])
      .filter((row) => isStationType(row.station_type))
      .map((row) => ({ id: row.station_id, type: row.station_type as StationTotal['type'], name: row.station_name, startsAt: row.window_start, endsAt: row.window_end, total: Number(row.total) }))
    if (!log.error) {
      removals = ((log.data ?? []) as LogRow[]).map((row) => ({
        removedAt: row.log_removed_at, stationName: row.log_station_name, userName: row.log_user_name,
        userEmail: row.log_user_email, scannedAt: row.log_scanned_at, removedBy: row.log_removed_by,
      }))
    }
  } catch {
    loadError = 'Stations could not be loaded. Check that the station migrations have been run in Supabase, then refresh.'
  }

  return (
    <main className="flex min-h-svh flex-col px-6 py-6 md:px-10">
      <header className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <BrandMenu />
        <Link href="/staff/scan" className="transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          Station check-in
        </Link>
      </header>

      <section className="mx-auto w-full max-w-4xl flex-1 pb-24 pt-16 md:pt-24" aria-labelledby="stations-heading">
        <h1 id="stations-heading" className="text-balance text-4xl font-medium leading-none tracking-tight md:text-6xl">
          Manage <span className="font-serif font-normal italic text-primary">stations.</span>
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">
          Add, edit or delete the arrival, meal and session stations. Times are Austin time.
        </p>

        <div className="mt-12">
          {loadError ? <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{loadError}</p> : <StationAdmin stations={stations} />}
        </div>

        {!loadError && (
          <section aria-labelledby="unmarks-heading" className="mt-20">
            <h2 id="unmarks-heading" className="text-2xl font-medium tracking-tight">Recent unmarks</h2>
            <p className="mt-2 text-sm text-muted-foreground">Every check-in that staff removed, newest first.</p>
            {removals.length === 0 ? (
              <p className="mt-6 text-sm text-muted-foreground">Nothing has been unmarked yet.</p>
            ) : (
              <ul className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
                {removals.map((removal, index) => (
                  <li key={`${removal.removedAt}-${index}`} className="p-4">
                    <p className="font-medium">
                      {removal.userName}
                      {removal.userEmail && removal.userEmail !== removal.userName && <span className="ml-2 text-xs font-normal text-muted-foreground">{removal.userEmail}</span>}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Unmarked at {removal.stationName} on {formatDayTime(removal.removedAt)}{removal.removedBy ? ` by ${removal.removedBy}` : ''}. Originally scanned {formatDayTime(removal.scannedAt)}.
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </section>
    </main>
  )
}
