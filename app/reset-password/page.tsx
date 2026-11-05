import { ResetPasswordForm } from './reset-password-form'

export const metadata = { title: 'Choose a new password | Hook ’Em Hacks' }

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-svh items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Choose a new password
        </h1>
        <p className="mt-2 text-muted-foreground">Use at least 8 characters.</p>
        <div className="mt-8">
          <ResetPasswordForm />
        </div>
      </div>
    </main>
  )
}