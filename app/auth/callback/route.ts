import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { loginDestination } from '@/lib/auth-navigation'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const store = await cookies()
  const next = loginDestination(store.get('hookem-google-next')?.value)
  store.set('hookem-google-next', '', { path: '/auth/callback', maxAge: 0 })

  const code = request.nextUrl.searchParams.get('code')
  if (code && process.env.SIGNUP_ENABLED !== 'false') {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) redirect(next)
  }

  const params = new URLSearchParams({ error: 'google' })
  if (next !== '/') params.set('next', next)
  redirect(`/login?${params}`)
}
