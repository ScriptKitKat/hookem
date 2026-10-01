import type { Metadata } from 'next'
import { ApplyHero } from '@/components/apply-hero'
import { Faq } from '@/components/faq'
import { Footer } from '@/components/footer'

export const metadata: Metadata = {
  title: "Apply | Hook 'Em Hacks 2027",
  description: "Apply to Hook 'Em Hacks 2027, the AI hackathon at The University of Texas at Austin.",
}

export default function ApplyPage() {
  return (
    <main>
      <ApplyHero />
      <Faq />
      <Footer />
    </main>
  )
}