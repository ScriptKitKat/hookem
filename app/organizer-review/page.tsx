import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireOrganizer, RequestError } from '@/lib/server/event-applications'
import { OrganizerReview } from '@/components/organizer-review'

export const metadata: Metadata = {
  title: "Organizer Review | Hook 'Em Hacks",
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function OrganizerReviewPage() {
  try {
    await requireOrganizer()
  } catch (error) {
    if (error instanceof RequestError) {
      redirect(error.status === 401 ? '/login?next=/organizer-review' : '/announcements')
    }
    throw error
  }
  return (
    <main className="portal mx-auto min-h-svh max-w-6xl px-6 py-10 md:px-10">
      <Link href="/announcements" className="text-sm underline underline-offset-4">Announcements</Link>
      <p className="mt-12 text-sm text-primary">2027 hackathon · Organizers</p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight">Application review</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">Review submitted applications and save internal decisions. Decisions stay private until publishing is added.</p>
      <OrganizerReview />
    </main>
  )
}
