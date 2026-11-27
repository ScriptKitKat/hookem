'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Re-reads the page's server data on a timer while the tab is visible, so changes made by
 * staff (a scan, or an unmark) show up without a manual reload. Renders nothing. */
export function AutoRefresh({ intervalMs = 30000 }: { intervalMs?: number }) {
  const router = useRouter()
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh()
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [router, intervalMs])
  return null
}
