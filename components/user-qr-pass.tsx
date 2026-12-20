'use client'

import { useEffect, useState, useTransition } from 'react'
import { getMyQrPass } from '@/app/my-qr/actions'

export function UserQrPass() {
  const [code, setCode] = useState<string | null>(null)
  const [image, setImage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let cancelled = false
    getMyQrPass().then((result) => {
      if (cancelled) return
      setCode(result.code ?? null)
      setError(result.error ?? null)
    }).catch(() => { if (!cancelled) setError('Your pass could not be loaded. Try again.') })
    return () => { cancelled = true }
  }, [reload])
  useEffect(() => {
    let cancelled = false
    setImage(null)
    if (code) import('qrcode').then((qr) => qr.toDataURL(code, { width: 640, margin: 4 }))
      .then((url) => { if (!cancelled) setImage(url) })
      .catch(() => { if (!cancelled) setError('The QR image could not be generated. You can still show the pass code below.') })
    return () => { cancelled = true }
  }, [code])

  function replacePass() {
    if (!window.confirm('Replace your QR pass? Previously saved images will stop working. Your attendance history will be kept.')) return
    startTransition(async () => {
      try {
        const result = await getMyQrPass(true)
        if (result.error) { setError(result.error); return }
        setCode(result.code ?? null)
        setError(null)
      } catch { setError('Your pass could not be replaced. Try again.') }
    })
  }

  return <section aria-label="Your QR pass" className="rounded-2xl border border-border bg-card p-6">
    {image ? <><img src={image} width={320} height={320} alt="Your personal QR pass" className="mx-auto my-6 max-w-full" /><a href={image} download="hookem-qr-pass.png" className="block text-center text-sm underline">Download pass</a></> : !error && <p role="status" className="my-6 text-sm">Loading your pass…</p>}
    {code && <details className="mt-5 text-sm"><summary className="cursor-pointer">Show pass code</summary><code className="mt-3 block select-all break-all">{code}</code></details>}
    {error && <div role="alert" className="mt-4 text-sm text-destructive">{error} <button type="button" onClick={() => { setError(null); setReload((value) => value + 1) }} className="underline">Retry</button></div>}
    {code && <button type="button" disabled={pending} onClick={replacePass} className="mt-6 rounded-full border border-border px-5 py-2 text-sm disabled:opacity-50">{pending ? 'Replacing pass…' : 'Replace my pass'}</button>}
  </section>
}
