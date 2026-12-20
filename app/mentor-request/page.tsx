import Link from 'next/link'
import { redirect } from 'next/navigation'
import { MentorLiveRefresh } from '@/components/mentor-live-refresh'
import { MentorRequestDashboard } from '@/components/mentor-request-dashboard'
import { mentorPageForRole, type HackerMentorRequest } from '@/lib/mentor-requests'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: "Request a mentor | Hook 'Em Hacks" }
export const dynamic = 'force-dynamic'

export default async function MentorRequestPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/mentor-request')

  const destination = mentorPageForRole(user.app_metadata.role)
  if (destination !== '/mentor-request') redirect(destination)

  const { data, error } = await client.rpc('get_my_mentor_requests')

  return (
    <main className="mx-auto min-h-svh w-full max-w-3xl px-6 py-12 sm:py-16">
      <Link href="/resources" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
        Back to resources
      </Link>
      <header className="mb-8 mt-5">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Request a mentor</h1>
        <p className="mt-3 text-muted-foreground">Tell us what you’re stuck on and where a mentor can find you.</p>
      </header>
      <MentorLiveRefresh />
      {error
        ? <p role="alert" className="rounded-2xl border border-border bg-card p-5">Your requests could not be loaded. Refresh the page to try again.</p>
        : <MentorRequestDashboard requests={(data ?? []) as HackerMentorRequest[]} />}
    </main>
  )
}
