import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BrandMenu } from '@/components/brand-menu'
import { StationScanner } from '@/components/station-scanner'
import { createClient } from '@/lib/supabase/server'
import { isStaffRole, isStationType, type StationTotal } from '@/lib/stations'
import { SignOutButton } from '@/components/sign-out-button'

export const metadata = { title: "Station check-in | Hook 'Em Hacks" }
export const dynamic = 'force-dynamic'

type TotalRow = {
  station_id: string
  station_name: string
  station_type: string
  window_start: string
  window_end: string
  total: number | string
}

export default async function StationScanPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/staff/scan')
  if (!isStaffRole(user.app_metadata.role)) redirect('/announcements')

  let totals: StationTotal[] = []
  let loadError: string | null = null
  try {
    const { data, error } = await client.rpc('station_totals')
    if (error) throw error
    totals = ((data ?? []) as TotalRow[])
      .filter((row) => isStationType(row.station_type))
      .map((row) => ({
        id: row.station_id,
        type: row.station_type as StationTotal['type'],
        name: row.station_name,
        startsAt: row.window_start,
        endsAt: row.window_end,
        total: Number(row.total),
      }))
  } catch {
    loadError = 'Stations could not be loaded. Check that the stations migration has been run in Supabase, then refresh.'
  }

  return (
    <main className="flex min-h-svh flex-col px-6 py-6 md:px-10">
      <header className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <BrandMenu />
        <div className="flex items-center gap-6">
  <Link href="/announcements" className="transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
    Announcements
  </Link>
  <SignOutButton className="uppercase tracking-[0.2em] transition-colors hover:text-foreground" />
</div>
      </header>

      <section className="mx-auto w-full max-w-4xl flex-1 pb-24 pt-16 md:pt-24" aria-labelledby="station-heading">
        <h1 id="station-heading" className="text-balance text-4xl font-medium leading-none tracking-tight md:text-6xl">
          Station <span className="font-serif font-normal italic text-primary">check-in.</span>
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">
          Choose the station you’re running, then scan each hacker’s My QR pass. The total on each card is how many hackers have been scanned there.
        </p>
        <div className="mt-12">
          {loadError ? <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{loadError}</p> : <StationScanner stations={totals} />}
        </div>
      </section>
    </main>
  )
}
