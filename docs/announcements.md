# Supabase announcements and check-ins

Use Node.js 22 or newer. Install dependencies with pnpm, copy `.env.example` to
`.env.local`, and fill in the project URL and publishable key from Supabase.
No service-role key is used by this app.

Run `supabase/migrations/202611170001_announcements.sql` in the Supabase SQL
editor, or apply it with `supabase db push` in a linked Supabase project. It is
additive to the feedback schema on `login-gate`. The public JSON fixtures and
browser check-ins are not imported: those check-ins cannot prove attendance or
account ownership. Create real announcements using an organizer account.

Create or invite accounts in Supabase Auth. Assign an organizer or admin with
trusted SQL (replace the email):

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"role":"organizer"}'::jsonb
where email = 'organizer@example.com';
```

The supported roles are `organizer` and `admin`; both can create, edit, delete,
and rotate event codes. Accounts without either role can read announcements and
check in. Roles come from protected app metadata, never editable user metadata.
Database functions read current metadata, so role removal immediately blocks
writes. Refresh the page after assigning or removing roles to update controls.

The feed stays public. Sign-in is required to check in. `/login` uses the cookie
session implementation shared with develop. The proxy keeps announcements public,
preserves protected application and resources routes, and refreshes sessions.
The announcement sign-in link returns users to `/announcements`; application
sign-in still returns to `/apply`. Password recovery retains its separate flow.
Users can read only their own check-ins. Database
permissions block direct writes, including requests made outside the app.

For optional self-service signup, set `SIGNUP_ENABLED=true` and enable signups
in Supabase Auth. For invite-only access, disable signups in Supabase Auth too:
the application flag alone does not disable the public Auth signup API.
Set the Supabase Site URL and allowed redirect URLs to your application origin.
For confirmed email signup, configure the confirmation email link as:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm account</a>
```

On `/announcements`, organizers see **New announcement**, **Edit**, and
**Delete**. Saving an event generates a QR image and downloadable PNG. Save the
QR before closing the editor: only its hash is retained. To replace a lost or
shared code, edit the event and select **Generate a new check-in code**. Rotation
invalidates the old QR and preserves existing check-ins. A QR proves possession
of the code, so display it at the event; it can still be shared by attendees.

Events with check-ins cannot become updates. Deleting an announcement removes
its check-ins, with a confirmation prompt. Repeated scans preserve the original
server timestamp. No attendance state is stored in localStorage.

Run `pnpm typecheck`, `pnpm test`, and `pnpm build`. Tests execute the actual
migration in embedded PostgreSQL with Supabase Auth fixtures, covering role
enforcement, direct API access, private codes, code rotation, duplicate scans,
account isolation, and deletion. A live Supabase smoke test still requires your
project configuration and accounts.
