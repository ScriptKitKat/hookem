import type { QrScanResult } from '@/lib/user-qr'

export type StationType = 'arrival' | 'meal' | 'session'
export const stationTypes: readonly StationType[] = ['arrival', 'meal', 'session']
export const stationTypeLabels: Record<StationType, string> = {
  arrival: 'Arrival',
  meal: 'Meals',
  session: 'Sessions and workshops',
}

export const stationTypeNames: Record<StationType, string> = { arrival: 'Arrival', meal: 'Meal', session: 'Session' }

export type Station = { id: string; type: StationType; name: string; startsAt: string; endsAt: string }
export type StationTotal = Station & { total: number }
/** One row of the organizer's "who is checked in" list. */
export type StationAttendee = {
  userId: string
  name: string
  email: string | null
  scannedAt: string
  scannedBy: string | null
}
/** One row of the unmark audit log. */
export type StationRemoval = {
  removedAt: string
  stationName: string
  userName: string
  userEmail: string | null
  scannedAt: string
  removedBy: string | null
}
/** Values from the add/edit station form. Times are Austin local time, as "YYYY-MM-DDTHH:mm". */
export type StationFormValues = { id?: string; type: StationType; name: string; startsLocal: string; endsLocal: string }
/** What record_station_check_in returns for a scanned badge. */
export type StationCheckInResult = {
  userId: string
  displayName: string
  stationName: string
  stationType: StationType
  checkedInAt: string
  alreadyCheckedIn: boolean
}

/** UI hint only. The database function checks the role again on every scan. */
export function isStaffRole(role: unknown): boolean {
  return role === 'organizer' || role === 'admin'
}

export function isStationType(value: unknown): value is StationType {
  return value === 'arrival' || value === 'meal' || value === 'session'
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

/** Earliest first, then by name. */
export function sortStations<T extends { startsAt: string; name: string }>(stations: readonly T[]): T[] {
  return [...stations].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.name.localeCompare(b.name))
}

/** Station groups in display order; types with no stations are left out. */
export function groupStations<T extends { type: StationType; startsAt: string; name: string }>(stations: readonly T[]) {
  return stationTypes
    .map((type) => ({ type, items: sortStations(stations.filter((station) => station.type === type)) }))
    .filter((group) => group.items.length > 0)
}

/** Sessions the attendee has been counted at. Arrival and meals are not engagement. */
export function engagementCount(stations: readonly Station[], checkedInStationIds: ReadonlySet<string>): number {
  return stations.filter((station) => station.type === 'session' && checkedInStationIds.has(station.id)).length
}

const TIME_ZONE = 'America/Chicago'
const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TIME_ZONE })
const dayLabelFormat = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: TIME_ZONE })

/** Stations grouped by the day they start, in Austin time, earliest day first and earliest station first.
 * Used by the organizer screen: "Saturday, Feb 27", then "Sunday, Feb 28". */
export function groupStationsByDay<T extends { startsAt: string; name: string }>(stations: readonly T[]) {
  const groups = new Map<string, { key: string; label: string; items: T[] }>()
  for (const station of sortStations(stations)) {
    const start = new Date(station.startsAt)
    const key = dayKeyFormat.format(start)
    let group = groups.get(key)
    if (!group) {
      group = { key, label: dayLabelFormat.format(start), items: [] }
      groups.set(key, group)
    }
    group.items.push(station)
  }
  return [...groups.values()]
}

const dayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: TIME_ZONE })
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TIME_ZONE })

export function formatCheckInTime(value: string): string {
  return timeFormat.format(new Date(value))
}

/** "Sat, Dec 5, 12:00 PM to 2:00 PM", or both days when a session runs past midnight. */
export function formatStationWindow(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  if (dayFormat.format(start) === dayFormat.format(end)) {
    return `${dayFormat.format(start)}, ${timeFormat.format(start)} to ${timeFormat.format(end)}`
  }
  return `${dayFormat.format(start)}, ${timeFormat.format(start)} to ${dayFormat.format(end)}, ${timeFormat.format(end)}`
}

const verdicts: Record<StationType, { done: string; repeat: string }> = {
  arrival: { done: 'Checked in', repeat: 'Already checked in' },
  meal: { done: 'OK to serve', repeat: 'Already ate' },
  session: { done: 'Counted', repeat: 'Already counted' },
}

/** Turns a database result into what the scanner shows: the attendee's name, big, plus the verdict. */
export function scanResultMessage(result: StationCheckInResult): QrScanResult {
  const verdict = verdicts[result.stationType] ?? verdicts.session
  if (result.alreadyCheckedIn) {
    return {
      title: result.displayName,
      tone: 'repeat',
      message: `${verdict.repeat}. First scanned at ${formatCheckInTime(result.checkedInAt)} for ${result.stationName}.`,
    }
  }
  return { title: result.displayName, tone: 'success', message: `${verdict.done}: ${result.stationName}.` }
}

// ---- Austin-time formatting for forms, the log and CSV files ----

const partsFormat = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23', timeZone: TIME_ZONE,
})
function austinParts(iso: string): Record<string, string> {
  return Object.fromEntries(partsFormat.formatToParts(new Date(iso)).map((part) => [part.type, part.value]))
}

/** "2027-02-27 12:04:09", for CSV files. */
export function austinDateTime(iso: string): string {
  const p = austinParts(iso)
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
}

/** "2027-02-27T12:00", the value a datetime-local input expects. */
export function toAustinInput(iso: string): string {
  const p = austinParts(iso)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** "Sat, Feb 27, 12:04 PM", for the unmark log. */
export function formatDayTime(value: string): string {
  const date = new Date(value)
  return `${dayFormat.format(date)}, ${timeFormat.format(date)}`
}

export const localDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

/** Returns a message for the first problem with the station form, or null when it is fine. */
export function validateStationForm(values: Pick<StationFormValues, 'type' | 'name' | 'startsLocal' | 'endsLocal'>): string | null {
  if (!isStationType(values.type)) return 'Choose a station type.'
  const name = values.name.trim()
  if (name.length < 1 || name.length > 120) return 'Give the station a name of up to 120 characters.'
  if (!localDateTimePattern.test(values.startsLocal) || !localDateTimePattern.test(values.endsLocal)) return 'Enter both a start and an end time.'
  if (values.endsLocal <= values.startsLocal) return 'The station must end after it starts.'
  return null
}

// ---- CSV ----

/** One CSV cell. Cells that start with = + - @ or a control character are prefixed with an apostrophe,
 * because names come from user profiles and spreadsheets would otherwise run them as formulas. */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** A CSV document with a byte-order mark (so Excel reads accents correctly) and CRLF line ends. */
export function buildCsv(rows: readonly (readonly unknown[])[]): string {
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/** Safe for a download file name. */
export function slugify(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'station'
}
