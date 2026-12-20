/** Only known destinations may be carried through the login form. */
export function loginDestination(value: unknown) {
  switch (value) {
    case '/apply':
    case '/organizer-review':
    case '/announcements':
    case '/my-qr':
    case '/staff/scan':
    case '/staff/stations':
    case '/mentor-request':
    case '/mentor':
    case '/mentor/summary':
      return value
    default:
      return '/'
  }
}
