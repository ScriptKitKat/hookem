import Link from 'next/link'
import { ChevronDown } from 'lucide-react'

const links = [
  { href: '/hacktoberfest', label: 'Hacktoberfest', className: 'text-primary hover:text-primary/80' },
  { href: '/2027', label: "Hook 'Em Hacks 2027 Hackathon", className: 'text-foreground/80 hover:text-foreground' },
]

export function BrandMenu() {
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
        <ul className="flex min-w-64 flex-col gap-1 rounded-xl border border-border bg-background/90 p-2 normal-case tracking-normal shadow-2xl backdrop-blur-md">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={`block rounded-lg px-3 py-2 text-sm transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-none ${link.className}`}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
