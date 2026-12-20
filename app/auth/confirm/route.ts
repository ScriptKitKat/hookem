import { type EmailOtpType } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { type NextRequest } from 'next/server'
import { loginDestination } from '@/lib/auth-navigation'
import { createClient } from '@/lib/supabase/server'

// Links in confirmation and password reset emails land here.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null

  if (tokenHash && type) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) {
      if (type === 'recovery') redirect('/reset-password')
      const cookieStore = await cookies()
      const destination = loginDestination(searchParams.get('next') ?? cookieStore.get('hookem-signup-next')?.value)
      cookieStore.set('hookem-signup-next', '', { path: '/auth/confirm', maxAge: 0 })
      redirect(destination === '/' ? '/announcements' : destination)
    }
    console.error('Auth confirm failed:', error.message)
  } else {
    console.error('Auth confirm failed: link is missing token_hash or type')
  }

  redirect(type === 'recovery' ? '/forgot-password?error=expired' : '/login?error=confirm')
}
