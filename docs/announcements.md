# Supabase announcements and check-ins

Use Node.js 22 or newer. Install dependencies with pnpm, copy `.env.example` to
`.env.local`, and fill in the project URL and publishable key from Supabase.
No service-role key is used by this app.

Follow [Supabase setup](SETUP.md) to install the schema for your project.
The legacy upgrade preserves announcements and attendance rows, adds personal
QR passes, and replaces the old event-code self-check-in flow. Create real
announcements using an organizer account.

Create or invite accounts in Supabase Auth. Assign an organizer or admin with
trusted SQL (replace the email):

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"role":"organizer"}'::jsonb
where email = 'organizer@example.com';
```

The supported roles are `organizer` and `admin`; both can create, edit, delete,
and record attendance by scanning user passes. Accounts without either role can
read announcements, show their own QR pass, and view their own attendance.
Roles come from protected app metadata, never editable user metadata.
Database functions read current metadata, so role removal immediately blocks
writes. Refresh the page after assigning or removing roles to update controls.

The feed stays public. Sign-in is required to show a personal pass. `/login` uses the cookie
session implementation shared with develop. The proxy keeps announcements public,
preserves protected application and resources routes, and refreshes sessions.
The announcement sign-in link returns users to `/announcements`; application
sign-in still returns to `/apply`. Password recovery retains its separate flow.
Users can read their own event check-ins. Organizers and admins can record
attendance using the event scanner. Database permissions block direct writes.

For optional self-service signup, set `SIGNUP_ENABLED=true` and enable signups
in Supabase Auth. For invite-only access, disable signups in Supabase Auth too:
the application flag alone does not disable the public Auth signup API.
Set the Supabase Site URL and allowed redirect URLs to your application origin.
For confirmed email signup, configure the confirmation email link as:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm account</a>
```

Users open **My QR pass** (`/my-qr`) to display or download their personal pass.
The prominent **Open my QR pass** button is shown only to attendees. Organizer
and admin accounts have scanning tools instead of personal passes.
The same pass identifies their account across events and future QR features.
They can replace it to revoke previously downloaded copies. This does not change
their account ID or attendance history.

On `/announcements`, organizers see **New announcement**, **Edit**, **Delete**,
and **Scan attendee passes** on each event. Select the event, scan a user's pass,
and wait for confirmation showing the attendee and event. Use **Scan next pass**
to continue. A manual pass-code input is available when a camera cannot be used.
The target attendee, operator, and server timestamp are saved atomically.

Historical self-scans are kept as `legacy_self_scan` and shown as awaiting
organizer confirmation. Scanning that attendee upgrades their row to
`organizer_scan` with the confirming operator and current timestamp. Subsequent
scans report **already marked present** and preserve that first organizer scan.

Events with check-ins cannot become updates. Deleting an announcement removes
its check-ins, with a confirmation prompt. Personal QR passes survive event
deletion. No attendance state is stored in localStorage.

See [user QR architecture](user-qr.md) for integrating another feature.

Run `pnpm typecheck`, `pnpm test`, and `pnpm build`. Tests use embedded PostgreSQL with Supabase Auth fixtures to check the
schema and migration chain, role enforcement, and duplicate scans. A live Supabase smoke test still requires your
project configuration and accounts.
