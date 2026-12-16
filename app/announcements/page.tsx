import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowUpRight } from 'lucide-react'
import { BrandMenu } from '@/components/brand-menu'
import { AnnouncementsFeed } from '@/components/announcements-feed'
import { canManageAnnouncements, type Announcement, type CheckIns } from '@/lib/announcements'
import { mentorPageForRole } from '@/lib/mentor-requests'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/login/actions'
import { QrPassButton } from '@/components/qr-pass-button'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: "Announcements | Hook 'Em Hacks",
  description: "Community news, upcoming events, and event check-ins from Hook 'Em Hacks at UT Austin.",
}

const mentorLinks = {
  '/mentor-request': 'Request a mentor',
  '/mentor': 'Mentor queue',
  '/mentor/summary': 'Mentor summary',
}

export default async function AnnouncementsPage() {
  let announcements: Announcement[] = []
  const checkIns: CheckIns = {}
  let signedIn = false
  let mentorPage: ReturnType<typeof mentorPageForRole> | null = null
  let canManage = false
  let loadError: string | null = null
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) throw new Error('Missing configuration')
    const client = await createClient()
    const { data: { user }, error: authError } = await client.auth.getUser()
    if (authError && authError.name !== 'AuthSessionMissingError') throw authError
    signedIn = Boolean(user)
    if (user) mentorPage = mentorPageForRole(user.app_metadata.role)
    canManage = canManageAnnouncements(user?.app_metadata.role)
    const { data, error } = await client.from('announcements').select('id,type,title,body,published_at,event_when,location').order('published_at', { ascending: false })
    if (error) throw error
    announcements = (data ?? []).map((row) => ({
      id: row.id, type: row.type, title: row.title, body: row.body,
      publishedAt: row.published_at.slice(0, 10),
      ...(row.type === 'event' ? { when: row.event_when, location: row.location } : {}),
    })) as Announcement[]
    if (user) {
      const result = await client.from('event_check_ins').select('event_id,checked_in_at,source').eq('user_id', user.id)
      if (result.error) throw result.error
      for (const row of result.data ?? []) checkIns[row.event_id] = { checkedInAt: row.checked_in_at, source: row.source }
    }
  } catch {
    loadError = 'Announcements could not be loaded. Please try again later.'
  }
  return (
    <main className="flex min-h-svh flex-col px-6 py-6 md:px-10">
      <header className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <BrandMenu />
        <Link href="/" className="transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          Home
        </Link>
      </header>

      <section className="mx-auto w-full max-w-5xl flex-1 pb-20 pt-20 md:pt-28" aria-labelledby="announcements-heading">
        <div className="rise mb-12 border-b border-border pb-10 md:mb-16 md:pb-14">
          <h1 id="announcements-heading" className="text-balance text-5xl font-medium leading-none tracking-tight md:text-7xl">
            Stay in the <span className="font-serif font-normal italic text-primary">loop.</span>
          </h1>
          <div className="mt-6 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">
              Announcements, Updates and Event Check-ins.
            </p>
            <a href="mailto:team@hookemhacks.com?subject=Join%20the%20waitlist" className="flex w-fit items-center gap-2 text-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              Apply <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="mb-8 flex flex-wrap items-center justify-end gap-5 text-sm">
          {canManage && <Link href="/staff/scan" className="rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">Station check-in</Link>}
          {!canManage && <QrPassButton signedIn={signedIn} />}
          {mentorPage && <Link href={mentorPage} className="underline underline-offset-4 hover:text-primary">{mentorLinks[mentorPage]}</Link>}
          {signedIn && <form action={signOut}><button className="underline underline-offset-4">Sign out</button></form>}
        </div>
        {loadError ? <p role="alert">{loadError}</p> : <AnnouncementsFeed announcements={announcements} initialCheckIns={checkIns} signedIn={signedIn} canManage={canManage} />}
      </section>

      <footer className="flex flex-col gap-2 border-t border-border py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between">
        <span>{"© 2026 Hook 'Em Hacks"}</span>
        <span>Austin, Texas.</span>
      </footer>
    </main>
  )
}
