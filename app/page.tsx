import { About } from '@/components/about'
import { Faq } from '@/components/faq'
import { Footer } from '@/components/footer'
import { Hero } from '@/components/hero'

export default function Page() {
  return (
    <main>
      <Hero />
      <About />
      <Faq />
      <Footer />
    </main>
  )
}