import Link from 'next/link'
import { ArrowUpRight, QrCode } from 'lucide-react'

export function QrPassButton({ signedIn = true }: { signedIn?: boolean }) {
  return <Link href={signedIn ? '/my-qr' : '/login?next=/my-qr'} className="group inline-flex items-center gap-3 rounded-2xl bg-primary px-6 py-4 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
    <span className="flex size-10 items-center justify-center rounded-xl bg-primary-foreground/15"><QrCode className="size-6" aria-hidden="true" /></span>
    {signedIn ? 'Open my QR pass' : 'Sign in for your QR pass'}
    <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
  </Link>
}
