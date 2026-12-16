import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BrandMenu } from '@/components/brand-menu'
import { UserQrPass } from '@/components/user-qr-pass'
import { StationChecklist } from '@/components/station-checklist'
import { createClient } from '@/lib/supabase/server'
import { canHaveUserQr } from '@/lib/user-qr'
import { isStationType, type Station } from '@/lib/stations'
import { SignOutButton } from '@/components/sign-out-button'
export const metadata = { title: "My QR pass | Hook 'Em Hacks" }
export const dynamic = 'force-dynamic'

export default async function MyQrPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/my-qr')
  if (!canHaveUserQr(user.app_metadata.role)) redirect('/announcements')

  // Stations and the attendee's own check-ins. If the stations migration hasn't been run yet,
  // the list is simply left out and the QR pass still works.
  let stations: Station[] = []
  const checkedIn: Record<string, string> = {}
  try {
    const [stationRows, checkInRows] = await Promise.all([
      client.from('stations').select('id,type,name,starts_at,ends_at'),
      client.from('station_check_ins').select('station_id,checked_in_at').eq('user_id', user.id),
    ])
    if (!stationRows.error && !checkInRows.error) {
      stations = (stationRows.data ?? [])
        .filter((row) => isStationType(row.type))
        .map((row) => ({ id: row.id, type: row.type, name: row.name, startsAt: row.starts_at, endsAt: row.ends_at }))
      for (const row of checkInRows.data ?? []) checkedIn[row.station_id] = row.checked_in_at
    }
  } catch {
    stations = []
  }

  return <main className="min-h-svh px-6 py-6 md:px-10">
    <header className="flex flex-wrap items-center justify-between gap-4 text-xs uppercase tracking-[0.2em]">
      <BrandMenu />
      <div className="flex items-center gap-6">
        <Link href="/announcements">Announcements</Link>
        <SignOutButton className="uppercase tracking-[0.2em] hover:text-primary" />
      </div>
    </header>
    <div className="mx-auto max-w-md py-16"><h1 className="mb-4 text-4xl font-medium">My QR pass</h1><p className="mb-6 break-all text-sm text-muted-foreground">{user.email}</p><UserQrPass />{stations.length > 0 && <StationChecklist stations={stations} checkedIn={checkedIn} />}</div>
  </main>
}
