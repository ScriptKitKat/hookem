'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isStaffRole, isUuid, type StationAttendee, type StationCheckInResult } from '@/lib/stations'
import { isUserQr } from '@/lib/user-qr'

type Response = { error: string; result?: never } | { result: StationCheckInResult; error?: never }

/** Records a staff scan. The database function checks the role, resolves the badge
 * and writes the row in one transaction; nothing here is trusted on its own. */
export async function recordStationCheckIn(stationId: string, code: string): Promise<Response> {
  if (!isUuid(stationId)) return { error: 'Choose a station first.' }
  if (!isUserQr(code)) return { error: 'That isn’t a Hook ’Em Hacks badge. Scan the QR on the hacker’s My QR pass.' }
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user || !isStaffRole(user.app_metadata.role)) return { error: 'Sign in as an organizer or admin to scan badges.' }
    const { data, error } = await client.rpc('record_station_check_in', { p_station_id: stationId, p_user_qr: code })
    if (error) {
      if (error.message.includes('Invalid user QR')) return { error: 'That badge isn’t valid. It may have been replaced. Ask the hacker to open My QR pass again.' }
      if (error.message.includes('Station not found')) return { error: 'That station no longer exists. Refresh the page and choose again.' }
      return { error: 'The scan could not be saved. Check the badge and station, then try again.' }
    }
    if (!data) return { error: 'The scan could not be saved. Try again.' }
    revalidatePath('/staff/scan')
    return { result: data as StationCheckInResult }
  } catch {
    return { error: 'The scan could not be saved. Try again.' }
  }
}

type AttendeeRow = {
  attendee_id: string
  attendee_name: string
  attendee_email: string | null
  scanned_at: string
  scanned_by_name: string | null
}

/** Everyone checked in at a station, newest first. Organizers and admins only (the database checks too). */
export async function listStationCheckIns(stationId: string): Promise<{ error: string; attendees?: never } | { attendees: StationAttendee[]; error?: never }> {
  if (!isUuid(stationId)) return { error: 'Choose a station first.' }
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user || !isStaffRole(user.app_metadata.role)) return { error: 'Sign in as an organizer or admin to see check-ins.' }
    const { data, error } = await client.rpc('station_attendees', { p_station_id: stationId })
    if (error) return { error: 'Check-ins could not be loaded. Make sure the station admin migration has been run, then try again.' }
    return {
      attendees: ((data ?? []) as AttendeeRow[]).map((row) => ({
        userId: row.attendee_id,
        name: row.attendee_name,
        email: row.attendee_email,
        scannedAt: row.scanned_at,
        scannedBy: row.scanned_by_name,
      })),
    }
  } catch {
    return { error: 'Check-ins could not be loaded. Try again.' }
  }
}

/** Unmarks a hacker at a station, for example after a scan by mistake. The hacker's own list updates too. */
export async function removeStationCheckIn(stationId: string, userId: string): Promise<{ error: string; removed?: never } | { removed: boolean; error?: never }> {
  if (!isUuid(stationId) || !isUuid(userId)) return { error: 'That check-in could not be found.' }
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user || !isStaffRole(user.app_metadata.role)) return { error: 'Sign in as an organizer or admin to unmark check-ins.' }
    const { data, error } = await client.rpc('remove_station_check_in', { p_station_id: stationId, p_user_id: userId })
    if (error) return { error: 'The check-in could not be removed. Try again.' }
    revalidatePath('/staff/scan')
    revalidatePath('/my-qr')
    return { removed: data === true }
  } catch {
    return { error: 'The check-in could not be removed. Try again.' }
  }
}
