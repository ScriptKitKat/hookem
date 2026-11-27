'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isStaffRole, isUuid, validateStationForm, type StationFormValues } from '@/lib/stations'

type Failure = { error: string; ok?: never }

function refresh() {
  revalidatePath('/staff/stations')
  revalidatePath('/staff/scan')
  revalidatePath('/my-qr')
}

/** Adds a station, or edits one when `values.id` is set. The database checks the role again. */
export async function saveStation(values: StationFormValues): Promise<Failure | { ok: true; error?: never }> {
  const problem = validateStationForm(values)
  if (problem) return { error: problem }
  if (values.id !== undefined && !isUuid(values.id)) return { error: 'That station could not be found.' }
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user || !isStaffRole(user.app_metadata.role)) return { error: 'Sign in as an organizer or admin to manage stations.' }
    const { error } = await client.rpc('save_station', {
      p_id: values.id ?? null,
      p_type: values.type,
      p_name: values.name.trim(),
      p_starts_local: values.startsLocal,
      p_ends_local: values.endsLocal,
    })
    if (error) {
      if (error.message.includes('Station not found')) return { error: 'That station no longer exists. Refresh the page.' }
      if (error.message.includes('end after')) return { error: 'The station must end after it starts.' }
      return { error: 'The station could not be saved. Check the details, then try again. If this keeps happening, run the station tools migration in Supabase.' }
    }
    refresh()
    return { ok: true }
  } catch {
    return { error: 'The station could not be saved. Try again.' }
  }
}

/** Deletes a station. If it has check-ins they are deleted too, and the caller must say so with `deleteCheckIns`. */
export async function deleteStation(stationId: string, deleteCheckIns: boolean): Promise<Failure | { ok: true; checkInsRemoved: number; error?: never }> {
  if (!isUuid(stationId)) return { error: 'That station could not be found.' }
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user || !isStaffRole(user.app_metadata.role)) return { error: 'Sign in as an organizer or admin to manage stations.' }
    const { data, error } = await client.rpc('delete_station', { p_id: stationId, p_delete_check_ins: deleteCheckIns })
    if (error) {
      if (error.message.includes('Station has check-ins')) return { error: 'This station has check-ins. Refresh the page and try again.' }
      if (error.message.includes('Station not found')) return { error: 'That station no longer exists. Refresh the page.' }
      return { error: 'The station could not be deleted. Try again.' }
    }
    refresh()
    return { ok: true, checkInsRemoved: Number(data ?? 0) }
  } catch {
    return { error: 'The station could not be deleted. Try again.' }
  }
}
