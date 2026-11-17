'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { canManageAnnouncements, parseAnnouncementInput } from '@/lib/announcements'

export type SaveState = { error?: string; message?: string; code?: string; id?: string }
async function managerClient() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user || !canManageAnnouncements(user.app_metadata.role)) throw new Error('Permission denied.')
  return client
}
export async function saveAnnouncement(_previous: SaveState, form: FormData): Promise<SaveState> {
  let input
  try { input = parseAnnouncementInput(form) } catch (error) {
    return { id: _previous.id, code: _previous.code, error: error instanceof Error ? error.message : 'Check the announcement fields.' }
  }
  try {
    const client = await managerClient()
    const { data, error } = await client.rpc('save_announcement', {
      p_id: input.id, p_type: input.type, p_title: input.title, p_body: input.body,
      p_when: input.when, p_location: input.location, p_rotate_code: input.rotateCode,
    })
    if (error) return { id: _previous.id, code: _previous.code, error: 'The announcement could not be saved. Check the fields; events with check-ins must remain events.' }
    revalidatePath('/announcements')
    return { message: 'Announcement saved.', code: data.code ?? undefined, id: data.id }
  } catch { return { id: _previous.id, code: _previous.code, error: 'You must be signed in as an organizer or admin to save announcements.' } }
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
export async function checkInToEvent(id: string, code: string): Promise<{ error?: string; checkedInAt?: string }> {
  if (!code || code.length > 512) return { error: 'Scan a valid event QR code.' }
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user) return { error: 'Sign in again to check in.' }
    const { data, error } = await client.rpc('check_in_to_event', { p_event_id: id, p_code: code })
    if (error || !data) return { error: 'Check-in failed. Confirm the event code and try again.' }
    revalidatePath('/announcements')
    return { checkedInAt: data }
  } catch { return { error: 'Check-in could not be saved. Try again.' } }
}
