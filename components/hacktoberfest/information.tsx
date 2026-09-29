export function Information() {
  return (
    <section id="information" className="scroll-mt-8 border-t border-border px-6 py-24 md:px-10 md:py-32">
      <div className="mx-auto flex max-w-5xl flex-col gap-16">
        <h2 className="max-w-3xl text-balance text-3xl leading-tight tracking-tight md:text-5xl">
          Hacktoberfest <span className="font-serif italic text-primary">information</span>
        </h2>

        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <h3 className="font-serif text-2xl italic">Build</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Find an open-source AI project, choose an issue, and turn your contribution into a pull request.
            </p>
          </div>
          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <h3 className="font-serif text-2xl italic">Collaborate</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Work alongside other Longhorns, exchange feedback, and help each other get changes across the finish line.
            </p>
          </div>
          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <h3 className="font-serif text-2xl italic">Learn</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Practice the real open-source workflow: issues, branches, reviews, and shipping code that others can use.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
