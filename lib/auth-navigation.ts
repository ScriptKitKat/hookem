/** Only known destinations may be carried through the login form. */
export function loginDestination(value: unknown): '/' | '/apply' | '/announcements' {
  return value === '/apply' || value === '/announcements' ? value : '/'
}
