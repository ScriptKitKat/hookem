'use server'

import { createClient } from '@/lib/supabase/server'
import { canHaveUserQr, isUserQr } from '@/lib/user-qr'

export async function getMyQrPass(rotate = false): Promise<{ code?: string; error?: string }> {
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user) return { error: 'Sign in to view your QR pass.' }
    if (!canHaveUserQr(user.app_metadata.role)) return { error: 'Organizer accounts do not have QR passes.' }
    const { data, error } = await client.rpc('get_my_qr_pass', { p_rotate: rotate === true })
    if (error || !isUserQr(data)) return { error: 'Your QR pass could not be loaded. Try again.' }
    return { code: data }
  } catch { return { error: 'Your QR pass could not be loaded. Try again.' } }
}
