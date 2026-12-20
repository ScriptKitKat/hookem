import Link from 'next/link'
import { BrandMenu } from '@/components/brand-menu'
import { APPLY_URL } from '@/lib/links'

export function ApplyHero() {
  return (
    <section className="relative flex min-h-svh flex-col overflow-hidden px-6 py-6 md:px-10">
      {/* soft glow behind the button */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 size-[42rem] -translate-x-1/2 -translate-y-[55%] rounded-full bg-primary/15 blur-3xl"
      />

      <header className="relative z-10 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
        <BrandMenu />
        <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-6">
          <Link href="/" className="transition-colors hover:text-foreground">
            Home
          </Link>
          <a href="#faq" className="transition-colors hover:text-foreground">
            FAQ
          </a>
          <a href={APPLY_URL} className="text-primary transition-colors hover:text-primary/80">
            Apply
          </a>
        </nav>
      </header>

      {/* centered call to action */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-8 text-center">
        <p className="rise text-xs uppercase tracking-[0.2em] text-muted-foreground">Austin, Texas · 2027</p>
        <h1 className="rise text-balance text-5xl font-medium leading-none tracking-tight md:text-7xl" style={{ animationDelay: '0.2s' }}>
          Applications
          <br />
          are <span className="font-serif text-6xl font-normal italic text-primary md:text-8xl">open</span>.
        </h1>
        <a
          href={APPLY_URL}
          className="rise group relative mt-4 inline-flex items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 px-14 py-6 text-2xl font-semibold uppercase tracking-[0.2em] text-primary shadow-[0_0_60px_-10px] shadow-primary/60 backdrop-blur-sm transition-all hover:scale-[1.04] hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:px-20 md:py-8 md:text-3xl"
          style={{ animationDelay: '0.5s' }}
        >
          Apply now
        </a>
        <p className="rise max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground" style={{ animationDelay: '0.7s' }}>
          Free to attend. No AI experience required. Just bring curiosity.
        </p>
      </div>

      <div className="relative z-10 mt-12 flex flex-col items-center gap-3 text-center">
        <span className="text-sm font-medium uppercase tracking-[0.6em] text-foreground md:text-2xl md:tracking-[0.8em]">
          {"Hook 'Em Hacks"}
        </span>
        <a href="#faq" className="text-xs uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground">
          Questions? See the FAQ ↓
        </a>
      </div>
    </section>
  )
}