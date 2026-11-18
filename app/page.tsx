import { About } from '@/components/about'
import { Faq } from '@/components/faq'
import { Footer } from '@/components/footer'
import { Hero } from '@/components/hero'
import { Sponsors } from '@/components/sponsors'
import { Tracks } from '@/components/tracks'

export default function Page() {
  return (
    <main>
      <Hero />
      <About />
      <Tracks />
      <Sponsors />
      <Faq />
      <Footer />
    </main>
  )
}