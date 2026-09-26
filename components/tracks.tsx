const tracks = [
  {
    title: 'Agents',
    body: 'Autonomous tools that plan, call APIs, and get real work done on your behalf.',
  },
  {
    title: 'Vision',
    body: 'Models that see — from accessibility tools to campus-scale computer vision.',
  },
  {
    title: 'Language',
    body: 'Chat, search, and writing tools built on LLMs, grounded in data that matters.',
  },
  {
    title: 'Impact',
    body: 'Applied ML for health, climate, and education across Austin and beyond.',
  },
]

export function Tracks() {
  return (
    <section id="tracks" className="scroll-mt-8 border-t border-border px-6 py-24 md:px-10 md:py-32">
      <div className="mx-auto flex max-w-5xl flex-col gap-16">
        <h2 className="max-w-3xl text-balance text-3xl leading-tight tracking-tight md:text-5xl">
          Pick a <span className="font-serif italic text-primary">track</span>, or build across all of them.
        </h2>

        <ul className="grid gap-10 sm:grid-cols-2 md:gap-12">
          {tracks.map((track) => (
            <li key={track.title} className="flex flex-col gap-3 border-t border-border pt-6">
              <h3 className="font-serif text-2xl italic">{track.title}</h3>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{track.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
