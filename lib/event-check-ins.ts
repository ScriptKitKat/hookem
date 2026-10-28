import type { EventAnnouncement } from './announcements'

export const CHECK_IN_STORAGE_KEY = 'hookem:event-check-ins:v1'

export type CheckIns = Record<string, string>

type CheckInStorage = Pick<Storage, 'getItem' | 'setItem'>

/** Ignore malformed records without letting them break the announcements feed. */
export function readCheckIns(storage: CheckInStorage): CheckIns {
  const raw = storage.getItem(CHECK_IN_STORAGE_KEY)
  if (!raw) return {}

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {}
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}

  return Object.fromEntries(
    Object.entries(parsed).filter(
      ([id, timestamp]) =>
        id !== '__proto__' &&
        id !== 'constructor' &&
        id !== 'prototype' &&
        typeof timestamp === 'string' &&
        /^\d{4}-\d{2}-\d{2}T/.test(timestamp) &&
        Number.isFinite(Date.parse(timestamp)),
    ),
  )
}

/** Save before reporting success. Storage errors are handled by the UI. */
export function checkInToEvent(
  storage: CheckInStorage,
  event: EventAnnouncement,
  qrValue: string,
): CheckIns | null {
  if (qrValue !== event.expectedQrValue) return null

  // Re-read before writing to preserve check-ins made in another tab.
  const checkIns = readCheckIns(storage)
  if (!Object.hasOwn(checkIns, event.id)) {
    checkIns[event.id] = new Date().toISOString()
    storage.setItem(CHECK_IN_STORAGE_KEY, JSON.stringify(checkIns))
  }
  return checkIns
}
