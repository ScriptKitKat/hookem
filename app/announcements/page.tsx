import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowUpRight } from 'lucide-react'
import { BrandMenu } from '@/components/brand-menu'
import { AnnouncementsFeed } from '@/components/announcements-feed'
import { announcements } from '@/lib/announcements'

export const metadata: Metadata = {
  title: "Announcements | Hook 'Em Hacks",
  description: "Community news, upcoming events, and event check-ins from Hook 'Em Hacks at UT Austin.",
}

export default function AnnouncementsPage() {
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
        <AnnouncementsFeed announcements={announcements} />
      </section>

      <footer className="flex flex-col gap-2 border-t border-border py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between">
        <span>{"© 2026 Hook 'Em Hacks"}</span>
        <span>Austin, Texas.</span>
      </footer>
    </main>
  )
}
