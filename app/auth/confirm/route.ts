import { type EmailOtpType } from '@supabase/supabase-js'
import { type NextRequest } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Only allow paths on this site, such as /reset-password.
function safeNext(value: string | null) {
  if (value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) {
    return value
  }
  return '/'
}

// Links in confirmation and password reset emails land here.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null

  if (tokenHash && type) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) {
      // A password reset always goes to the new password page.
      redirect(type === 'recovery' ? '/reset-password' : safeNext(searchParams.get('next')))
    }
    console.error('Auth confirm failed:', error.message)
  } else {
    console.error('Auth confirm failed: link is missing token_hash or type')
  }

  redirect(type === 'recovery' ? '/forgot-password?error=expired' : '/login?error=confirm')
}
