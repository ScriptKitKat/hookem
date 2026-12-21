import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'

const sponsors = [
  { name: 'Citadel', logo: '/sponsors/citadel.png', width: 52, height: 26, href: 'https://www.citadel.com/' },
  { name: 'AT&T', logo: '/sponsors/att.svg', width: 40, height: 40, href: 'https://www.att.com/' },
]

export function Sponsors() {
  return (
    <section id="sponsors" className="scroll-mt-8 border-t border-border px-6 py-24 md:px-10 md:py-32">
      <div className="mx-auto flex max-w-5xl flex-col gap-16">
        <h2 className="max-w-3xl text-balance text-3xl leading-tight tracking-tight md:text-5xl">
          Made possible by our <span className="font-serif italic text-primary">sponsors</span>.
        </h2>

        <ul className="grid gap-6 sm:grid-cols-2 md:gap-12">
          {sponsors.map(({ name, href, logo, width, height }) => (
            <li key={href} className="border-t border-border">
              <a
                href={href}
                className="group flex items-center justify-between gap-4 py-6 text-3xl font-medium tracking-tight transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:text-4xl"
              >
                <span className="flex min-h-10 items-center gap-4">
                  <Image src={logo} alt="" width={width} height={height} unoptimized />
                  {name}
                </span>
                <ArrowUpRight aria-hidden="true" className="size-6 text-muted-foreground transition-colors group-hover:text-primary" />
              </a>
            </li>
          ))}
        </ul>
        <p className="-mt-8 text-center font-serif text-2xl italic text-muted-foreground">More to come</p>

        <p className="text-sm text-muted-foreground">
          Interested in sponsoring?{' '}
          <a
            href="mailto:team@hookemhacks.com?subject=Sponsorship"
            className="text-foreground underline underline-offset-4 transition-colors hover:text-primary"
          >
            Email team@hookemhacks.com
          </a>
        </p>
      </div>
    </section>
  )
}