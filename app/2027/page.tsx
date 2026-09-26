import type { Metadata } from 'next'
import { EventPage } from '@/components/event-page'

export const metadata: Metadata = {
  title: "Hook 'Em Hacks 2027 Hackathon",
  description: "The Hook 'Em Hacks 2027 AI hackathon at The University of Texas at Austin.",
}

export default function Hackathon2027Page() {
  return (
    <EventPage
      eyebrow="Austin, Texas"
      title={
        <>
          {"Hook 'Em Hacks"}
          <br />
          <span className="font-serif font-normal italic text-primary">2027</span>
        </>
      }
      description="Our flagship AI hackathon. A weekend of building, mentors, and prizes at The University of Texas at Austin."
    />
  )
}
