import type { Metadata } from 'next'
import Link from 'next/link'
import { BrandMenu } from '@/components/brand-menu'
import { ApplicantPortal } from '@/components/applicant-portal'
import { Faq } from '@/components/faq'
import { Footer } from '@/components/footer'
import { SignOutButton } from '@/components/sign-out-button'

export const metadata: Metadata = {
  title: "Application Portal | Hook 'Em Hacks",
  description: "Your application portal for the Hook 'Em Hacks 2027 hackathon.",
}

export default function ApplyPage() {
  return (
    <div className="min-h-svh px-6 py-6 md:px-10">
      <a href="#application" className="sr-only focus:not-sr-only focus:block focus:pb-4 focus:underline">Skip to application</a>
      <header className="flex flex-wrap items-center justify-between gap-6 text-xs uppercase tracking-[0.15em]">
        <BrandMenu />
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-5 text-muted-foreground">
          <Link href="/#about" className="hover:text-foreground">About</Link>
          <Link href="/#tracks" className="hover:text-foreground">Tracks</Link>
          <Link href="#faq" className="hover:text-foreground">FAQ</Link>
          <a href="mailto:team@hookemhacks.com?subject=Sponsorship" className="hover:text-foreground">Sponsor</a>
          <Link href="/apply" aria-current="page" className="text-foreground">Apply</Link>
          <SignOutButton className="uppercase hover:text-foreground" />
        </nav>
      </header>
      <main id="application" className="portal mx-auto max-w-3xl py-16 md:py-24">
        <p className="text-sm text-primary">Hook &apos;Em Hacks 2027</p>
        <h1 className="mt-3 text-4xl font-medium tracking-tight sm:text-5xl">Application Portal</h1>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">Start here, save your progress, and return when you&apos;re ready.</p>
        <p className="mt-6 rounded-lg border border-border p-4 text-sm leading-relaxed text-muted-foreground">
          Use the same browser to return to your application. Submitted applications are available to organizers for review.
        </p>
        <ApplicantPortal />
      </main>
      <Faq />
      <Footer />
    </div>
  )
}
