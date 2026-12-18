// Replace each temporary label when the sponsor is ready to announce.
// Add an optional `href` to make the name a link to the sponsor's website.
const sponsors: { id: string; name: string; href?: string }[] = [
  {
    id: 'sponsor-1',
    // name: 'Sponsor name 1',
    name: 'Coming soon',
  },
  {
    id: 'sponsor-2',
    // name: 'Sponsor name 2',
    name: 'Coming soon',
  },
  {
    id: 'sponsor-3',
    // name: 'Sponsor name 3',
    name: 'Coming soon',
  },
]

export function Sponsors() {
  return (
    <section id="sponsors" className="scroll-mt-8 border-t border-border px-6 py-24 md:px-10 md:py-32">
      <div className="mx-auto flex max-w-5xl flex-col gap-16">
        <h2 className="max-w-3xl text-balance text-3xl leading-tight tracking-tight md:text-5xl">
          Made possible by our <span className="font-serif italic text-primary">sponsors</span>.
        </h2>

        <ul className="grid gap-10 sm:grid-cols-3 md:gap-12">
          {sponsors.map((sponsor) => (
            <li key={sponsor.id} className="flex flex-col gap-3 border-t border-border pt-6">
              <h3 className="font-serif text-2xl italic">
                {sponsor.href ? (
                  <a href={sponsor.href} className="transition-colors hover:text-primary">
                    {sponsor.name}
                  </a>
                ) : (
                  sponsor.name
                )}
              </h3>
            </li>
          ))}
        </ul>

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