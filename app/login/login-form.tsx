'use client'

import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'
import { login, loginWithGoogle, resendVerification, signup, type AuthState } from './actions'

const initialState: AuthState = {}

const inputClass =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700]'

function VerificationPrompt({ email, next, initial, onBack }: {
  email: string
  next?: string
  initial: AuthState
  onBack: (mode: 'login' | 'signup') => void
}) {
  const [result, resend, pending] = useActionState(resendVerification, initial)
  const [now, setNow] = useState(Date.now)
  const remaining = Math.max(0, Math.ceil(((result.retryAt ?? 0) - now) / 1000))
  useEffect(() => {
    if (!result.retryAt || result.retryAt <= Date.now()) {
      setNow(Date.now())
      return
    }
    const deadline = result.retryAt
    setNow(Date.now())
    const timer = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= deadline) clearInterval(timer)
    }, 1000)
    return () => clearInterval(timer)
  }, [result.retryAt])

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight">Check your email</h1>
      <p className="break-words">Look for a verification link at <strong>{email}</strong>.</p>
      <p className="text-sm text-muted-foreground">
        The email might land in your spam or junk folder.
      </p>
      <p role={result.error ? 'alert' : 'status'} className="text-sm">
        {result.error ?? (result !== initial ? 'Resend requested. Check your inbox for the latest link.' : result.message)}
      </p>
      <form action={resend}>
        <input type="hidden" name="email" value={email} />
        {next && <input type="hidden" name="next" value={next} />}
        <button type="submit" disabled={pending || remaining > 0}
          className="w-full rounded-md bg-[#BF5700] px-4 py-2.5 font-medium text-white disabled:opacity-60">
          {pending ? 'Sending…' : remaining ? `Resend verification email (${remaining}s)` : 'Resend verification email'}
        </button>
      </form>
      <div className="flex justify-between text-sm underline underline-offset-4">
        <button type="button" onClick={() => onBack('signup')}>Change email</button>
        <button type="button" onClick={() => onBack('login')}>Sign in</button>
      </div>
    </div>
  )
}

export function LoginForm({
  children,
  signupEnabled,
  notice,
  next,
}: {
  children: React.ReactNode
  signupEnabled: boolean
  notice?: string
  next?: string
}) {
  const [email, setEmail] = useState('')
  const [mode, setMode] = useState<'login' | 'signup'>(
    signupEnabled && next === '/apply' ? 'signup' : 'login',
  )
  const [loginState, loginAction, loginPending] = useActionState(login, initialState)
  const [signupState, signupAction, signupPending] = useActionState(signup, initialState)

  const isSignup = signupEnabled && mode === 'signup'
  const state = isSignup ? signupState : loginState
  const pending = isSignup ? signupPending : loginPending
  const [dismissed, setDismissed] = useState<AuthState>()
  if (state.verificationEmail && state !== dismissed) {
    return (
      <VerificationPrompt email={state.verificationEmail} next={next} initial={state}
        onBack={(target) => {
          setDismissed(state)
          setMode(target)
        }}
      />
    )
  }
  const message = state.verificationEmail ? undefined : state.error ?? state.message ?? notice
  const isError = Boolean(state.error ?? (!state.message && notice))

  return (
    <>
      {isSignup ? (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">Create an account</h1>
          <p className="mt-2 text-muted-foreground">
            {next === '/apply' ? 'Create your account to start your application.' : 'Join Hook ’Em Hacks.'}
          </p>
        </>
      ) : children}
      {signupEnabled && (
        <form action={loginWithGoogle} className="mt-8">
          {next && <input type="hidden" name="next" value={next} />}
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-3 rounded-md bg-white px-4 py-2.5 font-medium text-neutral-900 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
              <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9Z" />
              <path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36Z" />
            </svg>
            Continue with Google
          </button>
          <div className="mt-5 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
          </div>
        </form>
      )}
      <form key={mode} action={isSignup ? signupAction : loginAction} className="mt-5 space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            minLength={isSignup ? 8 : undefined}
            required
            className={inputClass}
          />
          {isSignup && (
            <p className="mt-1.5 text-sm text-muted-foreground">Use at least 8 characters.</p>
          )}
          {!isSignup && (
            <p className="mt-1.5 text-sm">
              <Link
                href="/forgot-password"
                className="text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700]"
              >
                Forgot your password?
              </Link>
            </p>
          )}
        </div>

        {isSignup && (
          <div>
            <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium">
              Confirm password
            </label>
            <input
              id="confirm"
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              className={inputClass}
            />
          </div>
        )}

        {message && (
          <p
            role={isError ? 'alert' : 'status'}
            className={isError ? 'text-sm text-red-600 dark:text-red-400' : 'text-sm'}
          >
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-[#BF5700] px-4 py-2.5 font-medium text-white hover:bg-[#A84D00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
        >
          {pending ? (isSignup ? 'Creating account…' : 'Signing in…') : isSignup ? 'Create account' : 'Sign in'}
        </button>
      </form>

      {signupEnabled && (
        <p className="mt-6 text-sm text-muted-foreground">
          {isSignup ? 'Already have an account?' : 'New here?'}{' '}
          <button
            type="button"
            onClick={() => setMode(isSignup ? 'login' : 'signup')}
            className="font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700]"
          >
            {isSignup ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      )}
    </>
  )
}
