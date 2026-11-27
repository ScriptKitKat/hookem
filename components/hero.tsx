import Link from 'next/link'
import { BrandMenu } from '@/components/brand-menu'
import { DotMatrixFlower } from '@/components/dot-matrix-flower'
import { SignOutButton } from '@/components/sign-out-button'
import { createClient } from '@/lib/supabase/server'

/** The home page is public, so only show Sign out to people who are actually signed in. */
async function isSignedIn(): Promise<boolean> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return false
  try {
    const client = await createClient()
    const { data: { user } } = await client.auth.getUser()
    return Boolean(user)
  } catch {
    return false
  }
}

export async function Hero() {
  const signedIn = await isSignedIn()
  return (
    <section className="relative flex min-h-svh flex-col px-6 py-6 md:px-10">
      <header className="flex flex-wrap items-center justify-between gap-5 text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <BrandMenu />
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-4 sm:gap-6">
          <a href="#about" className="transition-colors hover:text-foreground">
            About
          </a>
          <a href="#tracks" className="transition-colors hover:text-foreground">
            Tracks
          </a>
          <a href="#faq" className="transition-colors hover:text-foreground">
            FAQ
          </a>
          <Link href="/apply" className="text-primary transition-colors hover:text-primary/80">
            Apply
          </Link>
          <Link href="/resources" className="transition-colors hover:text-foreground">
            Resources
          </Link>
          <a
            href="mailto:team@hookemhacks.com?subject=Sponsorship"
            className="hidden transition-colors hover:text-foreground sm:inline"
          >
            Sponsor
          </a>
          {signedIn && (
            <SignOutButton className="rounded-full border border-border px-4 py-2 uppercase tracking-[0.2em] transition-colors hover:border-primary hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" />
          )}
        </nav>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center pt-8">
        <DotMatrixFlower className="aspect-[920/800] w-full max-w-sm touch-none md:max-w-xl -mt-16 md:-mt-24" />

        <div className="relative -mt-20 flex flex-col items-center text-center md:-mt-28">
          <h1
            className="rise text-balance text-5xl font-medium leading-none tracking-tight md:text-7xl"
            style={{ animationDelay: '0.6s' }}
          >
            Build what
            <br />
            <span className="font-serif text-6xl font-normal italic text-primary md:text-8xl">thinks</span>{' '}
            next.
          </h1>
          <p
            className="rise mt-6 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground md:text-base"
            style={{ animationDelay: '0.8s' }}
          >
            An AI-focused hackathon collective at The University of Texas at Austin. Bring an idea, leave with
            something that learns.
          </p>
          <Link
            href="/apply"
            className="rise mt-10 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background shadow-[0_0_40px_-8px] shadow-foreground/40 transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            style={{ animationDelay: '1s' }}
          >
            Apply now
          </Link>
          <Link href="/announcements" className="rise mt-4 rounded-full border border-border px-6 py-3 text-sm font-medium transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" style={{ animationDelay: '1s' }}>
            Announcements
          </Link>
        </div>
      </div>

      <div className="mt-12 grid grid-cols-3 items-end text-xs text-muted-foreground">
        <span>Austin, Texas</span>
        <span className="text-center">
          think. build. <span className="font-serif text-sm italic text-foreground">{"hook 'em"}</span>
        </span>
        <span className="text-right">Est. at UT</span>
      </div>
    </section>
  )
}