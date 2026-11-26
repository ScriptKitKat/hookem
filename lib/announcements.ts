type AnnouncementBase = { id: string; title: string; body: string; publishedAt: string }
export type UpdateAnnouncement = AnnouncementBase & { type: 'update' }
export type EventAnnouncement = AnnouncementBase & { type: 'event'; when: string; location: string }
export type Announcement = UpdateAnnouncement | EventAnnouncement
export type CheckIns = Record<string, { checkedInAt: string; source: 'legacy_self_scan' | 'organizer_scan' }>

export function canManageAnnouncements(role: unknown): boolean {
  return role === 'organizer' || role === 'admin'
}

export function parseAnnouncementInput(form: FormData) {
  const field = (key: string) => String(form.get(key) ?? '').trim()
  const id = field('id') || null
  const type = field('type')
  const title = field('title')
  const body = field('body')
  const when = field('when')
  const location = field('location')
  if (id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid announcement ID.')
  if (type !== 'update' && type !== 'event') throw new Error('Choose an announcement type.')
  if (!title || title.length > 200) throw new Error('Enter a title of up to 200 characters.')
  if (!body || body.length > 10000) throw new Error('Enter a message of up to 10,000 characters.')
  if (type === 'event' && (!when || when.length > 300 || !location || location.length > 300)) throw new Error('Enter an event time and location of up to 300 characters each.')
  return { id, type, title, body, when, location }
}
