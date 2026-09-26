const pillars = [
  {
    title: 'Hack',
    body: 'Weekend builds around agents, vision, language, and applied ML — scoped so you can actually ship.',
  },
  {
    title: 'Learn',
    body: 'Hands-on workshops and mentors from research labs and industry. First-timers are the point, not the exception.',
  },
  {
    title: 'Connect',
    body: 'A community of Longhorns who would rather prototype an answer than debate the question.',
  },
]

export function About() {
  return (
    <section id="about" className="border-t border-border px-6 py-24 md:px-10 md:py-32">
      <div className="mx-auto flex max-w-5xl flex-col gap-20">
        <p className="max-w-3xl text-balance text-3xl leading-tight tracking-tight md:text-5xl">
          We host hackathons for people who are curious about{' '}
          <span className="font-serif italic text-accent">intelligence</span> — and impatient enough to build it.
        </p>

        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          {pillars.map((pillar) => (
            <div key={pillar.title} className="flex flex-col gap-3">
              <h2 className="font-serif text-2xl italic">{pillar.title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{pillar.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
