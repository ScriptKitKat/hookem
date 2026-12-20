'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export function MentorLiveRefresh() {
  const router = useRouter()

  useEffect(() => {
    function refreshVisiblePage() {
      if (document.visibilityState === 'visible') router.refresh()
    }

    const interval = window.setInterval(refreshVisiblePage, 10_000)
    document.addEventListener('visibilitychange', refreshVisiblePage)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refreshVisiblePage)
    }
  }, [router])

  return null
}
