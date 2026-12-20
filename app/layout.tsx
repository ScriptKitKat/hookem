import { Analytics } from '@vercel/analytics/next'
import { FeedbackSection } from '@/components/feedback-section'
import type { Metadata, Viewport } from 'next'
import { Inter_Tight, Instrument_Serif } from 'next/font/google'
import './globals.css'

const interTight = Inter_Tight({
  subsets: ['latin'],
  variable: '--font-inter-tight',
})

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
})

export const metadata: Metadata = {
  title: "Hook 'Em Hacks — AI Hackathon at UT Austin",
  description:
    "Hook 'Em Hacks is an AI-focused hackathon organization at The University of Texas at Austin. Build what thinks next.",
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png?v=longhorn',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png?v=longhorn',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg?v=longhorn',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0b0c0a',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`dark bg-background ${interTight.variable} ${instrumentSerif.variable}`}
    >
      <body className="font-sans antialiased">
        {children}
        <FeedbackSection />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
