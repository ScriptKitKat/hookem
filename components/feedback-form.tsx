'use client'

import { useActionState } from 'react'
import { submitFeedback, type FeedbackState } from '@/app/actions/feedback'

const initialState: FeedbackState = {}

export function FeedbackForm() {
  const [state, formAction, pending] = useActionState(submitFeedback, initialState)

  if (state.message) {
    return (
      <p role="status" className="text-lg">
        {state.message}
      </p>
    )
  }

  return (
    <form action={formAction} className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">How was your experience? (optional)</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name="rating" value={n} className="peer sr-only" />
              <span className="flex size-10 items-center justify-center rounded-md border border-border font-medium peer-checked:border-[#BF5700] peer-checked:bg-[#BF5700] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#BF5700]">
                {n}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">1 is poor, 5 is great.</p>
      </fieldset>

      <div>
        <label htmlFor="message" className="mb-1.5 block text-sm font-medium">
          Your feedback
        </label>
        <textarea
          id="message"
          name="message"
          rows={5}
          required
          minLength={3}
          maxLength={2000}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700]"
        />
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-[#BF5700] px-5 py-2.5 font-medium text-white hover:bg-[#A84D00] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BF5700] focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
      >
        {pending ? 'Sending…' : 'Send feedback'}
      </button>
    </form>
  )
}
