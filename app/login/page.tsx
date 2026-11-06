import { LoginForm } from './login-form'

export const metadata = { title: 'Sign in | Hook ’Em Hacks' }

// Read the signup switch on every request, not once at build time.
export const dynamic = 'force-dynamic'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  const { error, next } = await searchParams
  const signupEnabled = process.env.SIGNUP_ENABLED === 'true'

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
          {next === '/apply' ? 'Sign in to start or continue your application.' : 'Sign in with your hacker account.'}
        </p>
        <div className="mt-8">
          <LoginForm signupEnabled={signupEnabled} notice={notice} next={next === '/apply' ? '/apply' : undefined} />
        </div>
      </div>
    </main>
  )
}
