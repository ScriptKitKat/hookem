'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { login, signup, type AuthState } from './actions'

const initialState: AuthState = {}

const inputClass =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700]'

export function LoginForm({
  signupEnabled,
  notice,
  next,
}: {
  signupEnabled: boolean
  notice?: string
  next?: string
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [loginState, loginAction, loginPending] = useActionState(login, initialState)
  const [signupState, signupAction, signupPending] = useActionState(signup, initialState)

  const isSignup = signupEnabled && mode === 'signup'
  const state = isSignup ? signupState : loginState
  const pending = isSignup ? signupPending : loginPending
  const message = state.error ?? state.message ?? notice
  const isError = Boolean(state.error ?? (!state.message && notice))

  return (
    <div>
      <form key={mode} action={isSignup ? signupAction : loginAction} className="space-y-4">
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
    </div>
  )
}
