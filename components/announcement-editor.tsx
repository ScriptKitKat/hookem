'use client'

import { useActionState, useEffect, useState } from 'react'
import type { Announcement } from '@/lib/announcements'
import { saveAnnouncement, type SaveState } from '@/app/announcements/actions'

const inputClass = 'mt-2 w-full rounded-lg border border-border bg-background px-3 py-2'

export function AnnouncementEditor({ announcement, onClose }: { announcement?: Announcement; onClose: () => void }) {
  const [type, setType] = useState(announcement?.type ?? 'update')
  const [state, action, pending] = useActionState<SaveState, FormData>(saveAnnouncement, {})
  const [qrImage, setQrImage] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    setQrImage(null)
    if (state.code) {
      import('qrcode').then((qr) => qr.toDataURL(state.code!, { width: 640, margin: 4 }))
        .then((url) => { if (!cancelled) setQrImage(url) }).catch(() => {})
    }
    return () => { cancelled = true }
  }, [state.code])
  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-6" aria-label="Announcement editor">
      <h2 className="mb-5 text-2xl">{announcement ? 'Edit announcement' : 'New announcement'}</h2>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={state.id ?? announcement?.id ?? ''} />
        <label className="block text-sm">Type<select name="type" value={type} onChange={(event) => setType(event.target.value as 'update' | 'event')} className={inputClass}><option value="update">Update</option><option value="event">Event</option></select></label>
        <label className="block text-sm">Title<input name="title" required maxLength={200} defaultValue={announcement?.title} className={inputClass} /></label>
        <label className="block text-sm">Message<textarea name="body" required maxLength={10000} rows={5} defaultValue={announcement?.body} className={inputClass} /></label>
        {type === 'event' && <>
          <label className="block text-sm">When<input name="when" required maxLength={300} defaultValue={announcement?.type === 'event' ? announcement.when : ''} className={inputClass} /></label>
          <label className="block text-sm">Location<input name="location" required maxLength={300} defaultValue={announcement?.type === 'event' ? announcement.location : ''} className={inputClass} /></label>
          {(announcement?.type === 'event' || state.id) && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="rotateCode" />Generate a new check-in code (invalidates the old QR)</label>}
          <p className="text-xs text-muted-foreground">An event with check-ins must remain an event.</p>
        </>}
        {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-primary">{state.message}</p>}
        {state.code && <div className="rounded-lg border border-primary p-4 text-sm"><p>Save this QR now. It is shown only when generated. Share it at the event.</p>{qrImage && <><img src={qrImage} width={320} height={320} alt="Event check-in QR code" className="mt-4 max-w-full" /><a href={qrImage} download={`event-${state.id}.png`} className="mt-3 inline-block underline">Download QR code</a></>}<code className="mt-3 block select-all break-all">{state.code}</code></div>}
        <div className="flex gap-3"><button disabled={pending} className="rounded-full bg-foreground px-5 py-2 text-background disabled:opacity-50">{pending ? 'Saving…' : 'Save announcement'}</button><button type="button" disabled={pending} onClick={onClose} className="rounded-full border border-border px-5 py-2">Close editor</button></div>
      </form>
    </section>
  )
}
