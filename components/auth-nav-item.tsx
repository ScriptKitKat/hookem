import Link from 'next/link'
import { SignOutButton } from '@/components/sign-out-button'
import { createClient } from '@/lib/supabase/server'

// Nav item that shows "Log in" for visitors and "Sign out" for signed-in users.
// Server component: it checks the session cookie on each request.
export async function AuthNavItem({ className }: { className?: string }) {
  let signedIn = false

  // Public pages still load if Supabase isn't configured; they just show "Log in".
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    try {
      const supabase = await createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      signedIn = Boolean(user)
    } catch {
      signedIn = false
    }
  }

  if (signedIn) return <SignOutButton className={className} />

  const signupEnabled = process.env.SIGNUP_ENABLED !== 'false'
  return (
    <Link href="/login" className={className}>
      {signupEnabled ? 'Log in / Sign up' : 'Log in'}
    </Link>
  )
}