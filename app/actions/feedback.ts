'use server'

import { createClient } from '@/lib/supabase/server'

export type FeedbackState = { error?: string; message?: string }

export async function submitFeedback(
  _prev: FeedbackState,
  formData: FormData,
): Promise<FeedbackState> {
  // The form is hidden until FEEDBACK_ENABLED=true, and blocked here too.
  if (process.env.FEEDBACK_ENABLED !== 'true') {
    return { error: 'Feedback isn’t open yet.' }
  }

  const message = String(formData.get('message') ?? '').trim()
  const ratingNumber = Number(formData.get('rating'))
  const rating =
    Number.isInteger(ratingNumber) && ratingNumber >= 1 && ratingNumber <= 5
      ? ratingNumber
      : null

  if (message.length < 3) {
    return { error: 'Write a few words so we know what to look at.' }
  }
  if (message.length > 2000) {
    return { error: 'Keep feedback under 2,000 characters.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('feedback').insert({ message, rating })

  if (error) {
    return { error: 'We couldn’t send your feedback. Try again in a moment.' }
  }

  return { message: 'Thanks. Your feedback was sent to the organizers.' }
}
