import Link from 'next/link'
import { redirect } from 'next/navigation'
import { mentorPageForRole, type MentorRequestSummary } from '@/lib/mentor-requests'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: "Mentor summary | Hook 'Em Hacks" }
export const dynamic = 'force-dynamic'

function formatWait(seconds: number | null) {
  if (seconds === null) return '—'
  if (seconds < 60) return '<1 min'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining ? `${hours} hr ${remaining} min` : `${hours} hr`
}

export default async function MentorSummaryPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/mentor/summary')

  const destination = mentorPageForRole(user.app_metadata.role)
  if (destination !== '/mentor/summary') redirect(destination)

  const { data, error } = await client.rpc('get_mentor_request_summary')
  const summary = data as MentorRequestSummary | null

  return (
    <main className="mx-auto min-h-svh w-full max-w-5xl px-6 py-12 sm:py-16">
      <Link href="/resources" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
        Back to resources
      </Link>
      <h1 className="mb-8 mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">Mentor summary</h1>
      {error || !summary ? (
        <p role="alert" className="rounded-2xl border border-border bg-card p-5">The mentor summary could not be loaded. Refresh the page to try again.</p>
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Open requests', value: summary.open_count },
              { label: 'Median time to first claim', value: formatWait(summary.median_wait_seconds) },
              { label: 'Longest current wait', value: formatWait(summary.oldest_open_seconds) },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-2xl border border-border bg-card p-5">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-2 text-3xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="mentor-workload" className="mt-8">
            <h2 id="mentor-workload" className="mb-3 text-xl font-semibold">Mentor workload</h2>
            {summary.mentors.length === 0 ? (
              <p className="text-sm text-muted-foreground">No mentor profiles yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                <table aria-labelledby="mentor-workload" className="w-full text-left text-sm">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">Mentor</th>
                      <th scope="col" className="px-4 py-3 font-medium">Availability</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">Active</th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">Resolved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {summary.mentors.map((mentor) => (
                      <tr key={mentor.user_id}>
                        <th scope="row" className="min-w-28 break-words px-4 py-3 font-semibold">{mentor.display_name}</th>
                        <td className="px-4 py-3">{mentor.available ? 'Available' : 'Unavailable'}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{mentor.active_count}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{mentor.resolved_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
