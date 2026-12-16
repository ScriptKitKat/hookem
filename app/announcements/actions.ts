'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { canManageAnnouncements, parseAnnouncementInput } from '@/lib/announcements'
import { isUserQr, type AttendanceResult } from '@/lib/user-qr'

export type SaveState = { error?: string; message?: string; id?: string }
async function managerClient() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user || !canManageAnnouncements(user.app_metadata.role)) throw new Error('Permission denied.')
  return client
}
export async function saveAnnouncement(_previous: SaveState, form: FormData): Promise<SaveState> {
  let input
  try { input = parseAnnouncementInput(form) } catch (error) {
    return { id: _previous.id, error: error instanceof Error ? error.message : 'Check the announcement fields.' }
  }
  try {
    const client = await managerClient()
    const { data, error } = await client.rpc('save_announcement', {
      p_id: input.id, p_type: input.type, p_title: input.title, p_body: input.body,
      p_when: input.when, p_location: input.location,
    })
    if (error) return { id: _previous.id, error: 'The announcement could not be saved. Check the fields; events with check-ins must remain events.' }
    revalidatePath('/announcements')
    return { message: 'Announcement saved.', id: data.id }
  } catch { return { id: _previous.id, error: 'You must be signed in as an organizer or admin to save announcements.' } }
}
export async function deleteAnnouncement(id: string): Promise<string | null> {
  try {
    const client = await managerClient()
    const { error } = await client.rpc('delete_announcement', { p_id: id })
    if (error) return 'The announcement could not be deleted. Refresh and try again.'
    revalidatePath('/announcements')
    return null
  } catch { return 'You must be signed in as an organizer or admin to delete announcements.' }
}
export async function recordEventAttendance(id: string, code: string): Promise<{ error: string; attendance?: never } | { attendance: AttendanceResult; error?: never }> {
  if (!isUserQr(code)) return { error: 'Scan an attendee’s user QR pass.' }
  try {
    const client = await managerClient()
    const { data, error } = await client.rpc('record_event_attendance', { p_event_id: id, p_user_qr: code })
    if (error || !data) return { error: 'Attendance could not be saved. Check the attendee’s pass and event, then try again.' }
    revalidatePath('/announcements')
    return { attendance: data as AttendanceResult }
  } catch { return { error: 'Sign in as an organizer or admin to record attendance.' } }
}
