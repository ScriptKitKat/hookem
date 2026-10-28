import announcementData from '../data/announcements.json' with { type: 'json' }

type AnnouncementBase = {
  /** Keep IDs stable: local check-ins are associated with these IDs. */
  id: string
  title: string
  body: string
  publishedAt: string
}

export type UpdateAnnouncement = AnnouncementBase & {
  type: 'update'
}

export type EventAnnouncement = AnnouncementBase & {
  type: 'event'
  when: string
  location: string
  /** Prototype only. This value is public and must never be treated as a secret. */
  expectedQrValue: string
  demo?: boolean
}

export type Announcement = UpdateAnnouncement | EventAnnouncement

function invalidEntry(index: number, message: string): never {
  throw new Error(`data/announcements.json: entry ${index + 1} ${message}`)
}

function requiredString(entry: Record<string, unknown>, field: string, index: number): string {
  const value = entry[field]
  if (typeof value !== 'string' || value.trim() === '') {
    invalidEntry(index, `must have a non-empty "${field}" string.`)
  }
  return value
}

/** Validate editable JSON so mistakes fail with a useful message before rendering. */
export function parseAnnouncements(data: unknown): Announcement[] {
  if (!Array.isArray(data)) throw new Error('data/announcements.json must contain an array of announcements.')

  const ids = new Set<string>()
  const eventCodes = new Set<string>()

  return data.map((value: unknown, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) invalidEntry(index, 'must be an object.')
    const entry = value as Record<string, unknown>
    const id = requiredString(entry, 'id', index)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ['constructor', 'prototype'].includes(id)) {
      invalidEntry(index, 'must have an "id" using lowercase letters, numbers, and single hyphens, without reserved names.')
    }
    if (ids.has(id)) invalidEntry(index, `has a duplicate "id": "${id}".`)
    ids.add(id)

    const publishedAt = requiredString(entry, 'publishedAt', index)
    const date = new Date(`${publishedAt}T00:00:00.000Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== publishedAt) {
      invalidEntry(index, 'must have a real "publishedAt" date in YYYY-MM-DD format.')
    }

    const base: AnnouncementBase = {
      id,
      title: requiredString(entry, 'title', index),
      body: requiredString(entry, 'body', index),
      publishedAt,
    }

    if (entry.type === 'update') return { ...base, type: 'update' }
    if (entry.type !== 'event') invalidEntry(index, 'must have "type" set to "update" or "event".')

    const expectedQrValue = requiredString(entry, 'expectedQrValue', index)
    if (eventCodes.has(expectedQrValue)) invalidEntry(index, 'must have an "expectedQrValue" unique to this event.')
    eventCodes.add(expectedQrValue)
    if (entry.demo !== undefined && typeof entry.demo !== 'boolean') invalidEntry(index, 'must use a boolean for "demo".')

    return {
      ...base,
      type: 'event',
      when: requiredString(entry, 'when', index),
      location: requiredString(entry, 'location', index),
      expectedQrValue,
      ...(entry.demo === undefined ? {} : { demo: entry.demo }),
    }
  })
}

/** Content is parsed from JSON by Next.js, then validated here. */
export const announcements = parseAnnouncements(announcementData)

