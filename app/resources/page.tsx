import Link from 'next/link'
import { mentorPageForRole } from '@/lib/mentor-requests'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Hackathon resources | Hook ’Em Hacks' }

// Edit these lists to change what shows on the page.

const whereToStart = [
  {
    title: 'Pick a track',
    body: 'Read through the tracks and choose the one that interests you most. You can change your mind while you brainstorm.',
  },
  {
    title: 'Find your team',
    body: 'Teams are optional. Hack with friends, meet people at the event, or work solo.',
  },
  {
    title: 'Build a small version first',
    body: 'Get something simple working in the first few hours, then add to it. A finished small project beats an unfinished big one.',
  },
  {
    title: 'Ask a mentor early',
    body: 'Mentors are there to help, especially if this is your first hackathon. Request one as soon as you get stuck.',
    mentorHelp: true,
  },
]

// To add a video, copy the ID from a YouTube link:
// https://www.youtube.com/watch?v=VIDEO_ID  ->  { title: 'Intro to hackathons', youtubeId: 'VIDEO_ID' }
const introVideos: { title: string; youtubeId: string }[] = []

export default async function ResourcesPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  const mentorPage = mentorPageForRole(user?.app_metadata.role)
  const mentorLinkLabel = {
    '/mentor-request': 'Request a mentor',
    '/mentor': 'Open the mentor queue',
    '/mentor/summary': 'View the mentor summary',
  }[mentorPage]

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <Link
        href="/"
        className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Back to home
      </Link>

      <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance">
        Hackathon resources
      </h1>
      <p className="mt-3 max-w-prose text-lg text-muted-foreground">
        New to hackathons? Start here. More guides and workshop links will show up on this page.
      </p>

      <section aria-labelledby="where-to-start" className="mt-12">
        <h2 id="where-to-start" className="text-2xl font-semibold tracking-tight">
          Where to start
        </h2>
        <ol className="mt-6 space-y-6">
          {whereToStart.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#BF5700] text-sm font-semibold text-white"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="font-medium">{step.title}</h3>
                <p className="mt-1 max-w-prose text-muted-foreground">{step.body}</p>
                {step.mentorHelp && (
                  <Link href={mentorPage} className="mt-2 inline-block text-sm font-semibold text-primary underline underline-offset-4">
                    {mentorLinkLabel}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="intro-videos" className="mt-16">
        <h2 id="intro-videos" className="text-2xl font-semibold tracking-tight">
          Intro videos
        </h2>

        {introVideos.length === 0 ? (
          <p className="mt-4 text-muted-foreground">
            No videos yet. Check back before the event.
          </p>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {introVideos.map((video) => (
              <figure key={video.youtubeId}>
                <div className="aspect-video overflow-hidden rounded-md border border-border">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}`}
                    title={video.title}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="size-full"
                  />
                </div>
                <figcaption className="mt-2 text-sm">{video.title}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
