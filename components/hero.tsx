import Link from 'next/link'
import { AuthNavItem } from '@/components/auth-nav-item'
import { BrandMenu } from '@/components/brand-menu'
import { DotMatrixFlower } from '@/components/dot-matrix-flower'
import { hasSignedInUser } from '@/lib/supabase/signed-in-user'

export async function Hero() {
  const signedIn = await hasSignedInUser()
  return (
    <section className="relative flex min-h-svh flex-col px-6 py-6 md:px-10">
      <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-5 text-xs uppercase tracking-[0.2em] text-muted-foreground">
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
            href="#sponsors"
            className="hidden transition-colors hover:text-foreground sm:inline"
          >
            Sponsor
          </a>
          <AuthNavItem className="uppercase transition-colors hover:text-foreground" />
        </nav>
      </header>

      <div className="flex grow flex-col items-center justify-center gap-4 py-6 md:gap-5 md:py-8">
        <DotMatrixFlower className="block aspect-[920/800] w-full max-w-[min(17rem,40svh)] shrink-0 md:max-w-[min(28rem,44svh)]" />

        <div className="flex flex-col items-center text-center">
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
            className="rise mt-6 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background shadow-[0_0_40px_-8px] shadow-foreground/40 transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:mt-8"
            style={{ animationDelay: '1s' }}
          >
            Apply now
          </Link>
          {signedIn && <Link href="/announcements" className="rise mt-4 rounded-full border border-border px-6 py-3 text-sm font-medium transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" style={{ animationDelay: '1s' }}>
            Announcements
          </Link>}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 items-end text-xs text-muted-foreground">
        <span>Austin, Texas</span>
        <span className="text-center">
          think. build. <span className="font-serif text-sm italic text-foreground">{"hook 'em"}</span>
        </span>
        <span className="text-right">Est. at UT</span>
      </div>
    </section>
  )
}