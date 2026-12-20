import { ForgotPasswordForm } from './forgot-password-form'

export const metadata = { title: 'Reset password | Hook ’Em Hacks' }

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const notice =
    error === 'expired'
      ? 'That reset link has expired or was already used. Request a new one below.'
      : undefined

  return (
    <main className="flex min-h-svh items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Reset your password</h1>
        <p className="mt-2 text-muted-foreground">
          Enter your email and we’ll send you a link to choose a new one.
        </p>
        <div className="mt-8">
          <ForgotPasswordForm notice={notice} />
        </div>
      </div>
    </main>
  )
}