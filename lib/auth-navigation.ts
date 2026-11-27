/** Only known destinations may be carried through the login form. */
export function loginDestination(value: unknown): '/' | '/apply' | '/announcements' | '/my-qr' | '/staff/scan' | '/staff/stations' {
  return value === '/apply' || value === '/announcements' || value === '/my-qr' || value === '/staff/scan' || value === '/staff/stations' ? value : '/'
}
