import Link from 'next/link'
import { redirect } from 'next/navigation'
import { MentorLiveRefresh } from '@/components/mentor-live-refresh'
import { MentorQueuePanel } from '@/components/mentor-queue'
import { mentorPageForRole, type MentorQueue } from '@/lib/mentor-requests'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: "Mentor queue | Hook 'Em Hacks" }
export const dynamic = 'force-dynamic'

export default async function MentorPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/mentor')

  const destination = mentorPageForRole(user.app_metadata.role)
  if (destination !== '/mentor') redirect(destination)

  const { data, error } = await client.rpc('get_mentor_queue')
  const queue = data as MentorQueue | null
  const suggestedName = typeof user.user_metadata.full_name === 'string' ? user.user_metadata.full_name.slice(0, 80) : ''

  return (
    <main className="mx-auto min-h-svh w-full max-w-6xl px-6 py-12 sm:py-16">
      <Link href="/resources" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
        Back to resources
      </Link>
      <header className="mb-8 mt-5">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Mentor queue</h1>
        <p className="mt-3 text-muted-foreground">Open requests are listed oldest first.</p>
      </header>
      <MentorLiveRefresh />
      {error || !queue
        ? <p role="alert" className="rounded-2xl border border-border bg-card p-5">The mentor queue could not be loaded. Refresh the page to try again.</p>
        : <MentorQueuePanel queue={queue} suggestedName={suggestedName} />}
    </main>
  )
}
