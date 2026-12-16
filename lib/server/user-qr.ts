import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isUserQr, type QrIdentity } from '@/lib/user-qr'

/** For organizer tools needing identity without recording an event check-in.
 * Feature writes must resolve and authorize again inside their database function.
 */
export async function resolveUserQr(client: SupabaseClient, code: string): Promise<QrIdentity> {
  if (!isUserQr(code)) throw new Error('Scan a valid user QR pass.')
  const { data, error } = await client.rpc('resolve_user_qr', { p_code: code })
  if (error || !data) throw new Error('The user QR pass could not be verified.')
  return data as QrIdentity
}
