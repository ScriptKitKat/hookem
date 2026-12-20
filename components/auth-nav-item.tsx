import Link from 'next/link'
import { SignOutButton } from '@/components/sign-out-button'
import { hasSignedInUser } from '@/lib/supabase/signed-in-user'

// Nav item that shows "Log in" for visitors and "Sign out" for signed-in users.
// Server component: it checks the session cookie on each request.
export async function AuthNavItem({ className }: { className?: string }) {
  const signedIn = await hasSignedInUser()

  if (signedIn) return <SignOutButton className={className} />

  const signupEnabled = process.env.SIGNUP_ENABLED !== 'false'
  return (
    <Link href="/login" className={className}>
      {signupEnabled ? 'Log in / Sign up' : 'Log in'}
    </Link>
  )
}
