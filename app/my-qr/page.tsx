import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BrandMenu } from '@/components/brand-menu'
import { UserQrPass } from '@/components/user-qr-pass'
import { createClient } from '@/lib/supabase/server'
import { canHaveUserQr } from '@/lib/user-qr'

export const metadata = { title: "My QR pass | Hook 'Em Hacks" }
export const dynamic = 'force-dynamic'

export default async function MyQrPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/my-qr')
  if (!canHaveUserQr(user.app_metadata.role)) redirect('/announcements')
  return <main className="min-h-svh px-6 py-6 md:px-10">
    <header className="flex items-center justify-between text-xs uppercase tracking-[0.2em]"><BrandMenu /><Link href="/announcements">Announcements</Link></header>
    <div className="mx-auto max-w-md py-16"><h1 className="mb-4 text-4xl font-medium">My QR pass</h1><p className="mb-6 break-all text-sm text-muted-foreground">{user.email}</p><UserQrPass /></div>
  </main>
}
