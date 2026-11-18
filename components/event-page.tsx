import Link from 'next/link'
import { AuthNavItem } from '@/components/auth-nav-item'
import { BrandMenu } from '@/components/brand-menu'

type EventPageProps = {
  eyebrow: string
  title: React.ReactNode
  description: string
  sections?: { href: string; label: string }[]
  children?: React.ReactNode
}

export function EventPage({ eyebrow, title, description, sections = [], children }: EventPageProps) {
  return (
    <main>
      <section className="flex min-h-svh flex-col px-6 py-6 md:px-10">
        <header className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
          <BrandMenu />
          <nav aria-label="Page" className="flex items-center gap-4 sm:gap-6">
            {sections.map((section) => (
              <a key={section.href} href={section.href} className="transition-colors hover:text-foreground">
                {section.label}
              </a>
            ))}
            <Link href="/" className="transition-colors hover:text-foreground">
              Home
            </Link>
            <AuthNavItem className="uppercase transition-colors hover:text-foreground" />
          </nav>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{eyebrow}</p>
          <h1 className="text-balance text-5xl font-medium leading-none tracking-tight md:text-7xl">{title}</h1>
          <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">
            {description}
          </p>
          <a
            href="mailto:team@hookemhacks.com?subject=Join%20the%20waitlist"
            className="mt-4 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            Get notified
          </a>
        </div>
      </section>

      {children}
    </main>
  )
}