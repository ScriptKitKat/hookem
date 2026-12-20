import { LoginForm } from './login-form'
import { loginDestination } from '@/lib/auth-navigation'

export const metadata = { title: 'Sign in | Hook ’Em Hacks' }

// Read the signup switch on every request, not once at build time.
export const dynamic = 'force-dynamic'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  const { error, next } = await searchParams
  const destination = loginDestination(next)
  const signupEnabled = process.env.SIGNUP_ENABLED !== 'false'

  const notice =
    error === 'confirm'
      ? 'That confirmation link didn’t work. It may have expired. Try signing in, or create the account again.'
      : undefined

  return (
    <main className="flex min-h-svh items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Sign in to Hook ’Em Hacks
        </h1>
        <p className="mt-2 text-muted-foreground">
          {destination.startsWith('/mentor')
            ? 'Sign in to access mentor support.'
            : destination.startsWith('/staff/') || destination === '/organizer-review'
              ? 'Sign in with your organizer account.'
              : destination === '/apply'
                ? 'Sign in to start or continue your application.'
                : destination === '/announcements'
                  ? 'Sign in or create an account to view announcements.'
                  : destination === '/my-qr'
                    ? 'Sign in to show your QR pass and view your attendance.'
                    : 'Sign in with your hacker account.'}
        </p>
        <div className="mt-8">
          <LoginForm signupEnabled={signupEnabled} notice={notice} next={destination === '/' ? undefined : destination} />
        </div>
      </div>
    </main>
  )
}
