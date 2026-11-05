import { createClient } from '@/lib/supabase/server'
import { FeedbackForm } from './feedback-form'

// Add <FeedbackSection /> once in app/layout.tsx, after {children}.
// It shows only when FEEDBACK_ENABLED=true and the visitor is signed in,
// so it stays hidden until you turn it on near the end of the hackathon.
export async function FeedbackSection() {
  if (process.env.FEEDBACK_ENABLED !== 'true') return null

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  return (
    <section
      id="feedback"
      aria-labelledby="feedback-heading"
      className="mx-auto w-full max-w-2xl border-t border-border px-6 py-16"
    >
      <h2 id="feedback-heading" className="text-2xl font-semibold tracking-tight">
        Send us feedback
      </h2>
      <p className="mb-8 mt-2 text-muted-foreground">
        Tell the organizers what worked and what didn’t. We read every response.
      </p>
      <FeedbackForm />
    </section>
  )
}
