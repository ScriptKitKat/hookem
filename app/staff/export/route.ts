import { type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { austinDateTime, buildCsv, isStaffRole, isUuid, slugify, stationTypeNames, isStationType } from '@/lib/stations'

type ExportRow = {
  export_station_name: string
  export_station_type: string
  export_station_start: string
  export_attendee_name: string
  export_attendee_email: string | null
  export_scanned_at: string
  export_scanned_by: string | null
}

// Supabase returns at most 1,000 rows per request, so the export reads in pages.
const PAGE_SIZE = 500
const MAX_ROWS = 50000

/** Downloads check-ins as CSV: /staff/export?station=<station id>, or station=all. Organizers and admins only. */
export async function GET(request: NextRequest) {
  const station = request.nextUrl.searchParams.get('station') ?? 'all'
  if (station !== 'all' && !isUuid(station)) return new Response('Invalid station.', { status: 400 })

  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return new Response('Sign in to download check-ins.', { status: 401 })
  if (!isStaffRole(user.app_metadata.role)) return new Response('Only organizers and admins can download check-ins.', { status: 403 })

  const rows: ExportRow[] = []
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const { data, error } = await client
      .rpc('station_export', { p_station_id: station === 'all' ? null : station })
      .range(from, from + PAGE_SIZE - 1)
    if (error) return new Response('The export could not be created. Make sure the station tools migration has been run in Supabase.', { status: 500 })
    const page = (data ?? []) as ExportRow[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }

  const csv = buildCsv([
    ['Station', 'Type', 'Station starts (Austin)', 'Attendee', 'Email', 'Scanned at (Austin)', 'Scanned by'],
    ...rows.map((row) => [
      row.export_station_name,
      isStationType(row.export_station_type) ? stationTypeNames[row.export_station_type] : row.export_station_type,
      austinDateTime(row.export_station_start),
      row.export_attendee_name,
      row.export_attendee_email ?? '',
      austinDateTime(row.export_scanned_at),
      row.export_scanned_by ?? '',
    ]),
  ])

  const label = station === 'all' ? 'all' : slugify(rows[0]?.export_station_name ?? 'station')
  const today = austinDateTime(new Date().toISOString()).slice(0, 10)
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="hookem-check-ins-${label}-${today}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
