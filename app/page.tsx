import { About } from '@/components/about'
import { Faq } from '@/components/faq'
import { Hero } from '@/components/hero'
import { Tracks } from '@/components/tracks'

export default function Page() {
  return (
    <main>
      <Hero />
      <About />
      <Tracks />
      <Faq />
      <footer className="flex flex-col gap-2 border-t border-border px-6 py-8 text-xs text-muted-foreground sm:flex-row sm:justify-between md:px-10">
        <span>{"© 2026 Hook 'Em Hacks"}</span>
        <a href="mailto:team@hookemhacks.com" className="transition-colors hover:text-foreground">
          team@hookemhacks.com
        </a>
      </footer>
    </main>
  )
}
