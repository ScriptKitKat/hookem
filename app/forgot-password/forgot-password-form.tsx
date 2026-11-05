'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { requestPasswordReset, type AuthState } from '@/app/login/actions'

const initialState: AuthState = {}

const inputClass =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700]'

export function ForgotPasswordForm({ notice }: { notice?: string }) {
  const [state, formAction, pending] = useActionState(requestPasswordReset, initialState)

  return (
    <div>
      {state.message ? (
        <p role="status">{state.message}</p>
      ) : (
        <form action={formAction} className="space-y-4">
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

          {(state.error ?? notice) && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {state.error ?? notice}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-md bg-[#BF5700] px-4 py-2.5 font-medium text-white hover:bg-[#A84D00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
          >
            {pending ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}

      <p className="mt-6 text-sm text-muted-foreground">
        <Link
          href="/login"
          className="font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700]"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  )
}