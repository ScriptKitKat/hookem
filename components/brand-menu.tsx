import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { hasSignedInUser } from '@/lib/supabase/signed-in-user'

export async function BrandMenu() {
  const signedIn = await hasSignedInUser()
  if (!signedIn) {
    return (
      <Link href="/" className="font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
        {"Hook 'Em Hacks"}
      </Link>
    )
  }

  return (
    <div className="group relative">
      <Link
        href="/"
        aria-haspopup="true"
        className="flex items-center gap-1.5 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        {"Hook 'Em Hacks"}
        <ChevronDown
          aria-hidden="true"
          className="size-3 transition-transform duration-200 group-focus-within:rotate-180 group-hover:rotate-180"
        />
      </Link>

      <div className="invisible absolute left-0 top-full z-20 pt-3 opacity-0 transition-all duration-200 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <ul className="flex min-w-44 flex-col gap-1 rounded-xl border border-border bg-background/90 p-2 normal-case tracking-normal shadow-2xl backdrop-blur-md">
          <li>
            <Link
              href="/announcements"
              className="block rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-foreground/5 hover:text-primary focus-visible:bg-foreground/5 focus-visible:outline-none"
            >
              Announcements
            </Link>
          </li>
        </ul>
      </div>
    </div>
  )
}
