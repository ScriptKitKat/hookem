import type { NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'

// Next.js 16 calls this file "proxy" (it was "middleware" in Next.js 15 and earlier).
// Refresh sessions and enforce the public/protected routes in lib/supabase/proxy.ts.
export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: [
    // Run on everything except Next.js internals and static image files.
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
