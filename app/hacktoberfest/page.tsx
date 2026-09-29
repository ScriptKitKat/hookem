import type { Metadata } from 'next'
import { EventPage } from '@/components/event-page'
import { Information } from '@/components/hacktoberfest/information'

export const metadata: Metadata = {
  title: "Hacktoberfest | Hook 'Em Hacks",
  description: "Hook 'Em Hacks Hacktoberfest: a month of open-source AI building at UT Austin.",
}

export default function HacktoberfestPage() {
  return (
    <EventPage
      eyebrow="October at UT Austin"
      title={<span className="font-serif font-normal italic text-primary">Hacktoberfest</span>}
      description="A month of open-source AI building. Ship pull requests, pair with other Longhorns, and learn by contributing."
      sections={[{ href: '#information', label: 'Information' }]}
    >
      <Information />
    </EventPage>
  )
}
