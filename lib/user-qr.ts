/** Personal passes belong to attendees; staff use the scanning tools. */
export function canHaveUserQr(role: unknown): boolean {
  return role !== 'organizer' && role !== 'admin'
}

/** Versioned, opaque account identifier shared by all QR-enabled features. */
export function isUserQr(value: unknown): value is string {
  return typeof value === 'string' && value.length === 'hookem:user:v1:'.length + 64 && /^hookem:user:v1:[a-f0-9]{64}$/.test(value)
}

export type QrIdentity = { userId: string; displayName: string }
/** A scan either fails, or succeeds with a message. `title` and `tone` are optional:
 * station check-in uses them to show the attendee's name and a green or red result. */
export type QrScanResult =
  | { error: string; message?: never; title?: never; tone?: never }
  | { message: string; title?: string; tone?: 'success' | 'repeat'; error?: never }
export type AttendanceResult = QrIdentity & { checkedInAt: string; alreadyPresent: boolean }
