# Hackathon setup

Use Node.js 22 or newer. Run `npm ci`, copy `.env.example` to `.env.local`,
and fill in the Supabase project URL and publishable key from your project settings.
Set the same values in your deployment environment. Set
`SUPABASE_SERVICE_ROLE_KEY` to the project's server-only secret or service-role
key in both environments. Keep it out of Git and client-side environment variables.

## Database

Use the Supabase SQL Editor and choose the path that matches your project.

- **New Supabase project.** Run `supabase/schema.sql` once. It includes feedback,
  announcements, badge QR passes, arrival and meal stations, and mentor requests.
- **Existing Supabase project.** Run the following files from `supabase/migrations/`
  in order. These files can also be applied over a database that already ran
  either feature branch's SQL.

  1. `202611250001_legacy_upgrade.sql`
  2. `202611260001_stations.sql`
  3. `202611260002_station_admin.sql`
  4. `202611260003_station_tools.sql`
  5. `202611260004_mentor_requests.sql`
  6. `202612170001_applications_and_private_announcements.sql`

  If your project already has badge, station and mentor support, run only file
  6 from the new branch. It adds application storage and limits announcement
  reads to signed-in users. Apply it with the updated app; older public
  deployments will stop loading announcement data for signed-out visitors.

The legacy upgrade keeps announcements and existing attendance, and switches
event check-in from event codes to personal badge scans. The earlier
`202611170001_announcements.sql` is retained for migration history. The original
mentor branch and station branch both used version `202611260001`. If the original
mentor migration is already recorded under that version in the Supabase CLI
migration history, use the SQL Editor steps above to install the merged schema.
The timestamps alone cannot identify which feature that project applied.

## Accounts

In **Authentication → URL Configuration**, set the site URL to your deployed
app and allow the development callback URL. For self-service signup, set
`SIGNUP_ENABLED=true` locally and in the deployment, enable Supabase Auth signup, and configure the confirmation
link in the email template:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm account</a>
```

For invite-only access, disable signups in Supabase Auth and create or invite
accounts there. Hackers use ordinary accounts. Assign staff roles in protected
app metadata from the SQL Editor after creating the account:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"role":"organizer"}'::jsonb
where email = 'staff@example.com';
```

Use `organizer` or `admin` for scanners and the mentor summary. Use `mentor`
for people working the request queue. Mentors need to save a profile and
mark themselves available before claiming a request.

## Applications

- `/apply` saves drafts and submissions under the signed-in account. Applicants
  can upload an optional PDF résumé up to 4 MB. The school list uses the Texas
  Higher Education Coordinating Board’s [institution directory](https://reportcenter.highered.texas.gov/training-materials/agency-style-guide-march-2026/#page=42).
  Applicants can choose **Other** and type any institution.
- On `/announcements`, organizer and admin accounts can open **Applications**,
  view a submitted application, download its résumé, and save an internal decision.
  Applications and PDFs stay in Supabase and are served behind account checks.
- Use a staging account to submit a test application. In a separate organizer
  browser session, open **Applications**, verify the answers and download the
  PDF. Sign out and visit `/announcements` to verify the sign-in redirect.
  With the local server running, `npm run test:api` checks anonymous access.
- If you collected real submissions in the old local SQLite prototype, keep a
  backup and import them into the intended Supabase project after the migration.
  Run this from the repo root:

  ```bash
  node --env-file=.env.local scripts/import-legacy-applications.mjs /path/to/applications.sqlite
  ```

  Imported submissions, PDFs, and review decisions appear in the organizer list.
  Import leaves the SQLite database untouched, skips previously imported IDs,
  and keeps old browser-owned records available to organizers without linking
  them to Supabase accounts. Old drafts remain in the original prototype data.

## Event-day check

1. Sign in as an organizer and create an arrival station and one station per meal at `/staff/stations`.
2. Open `/my-qr` as a hacker. Scan the badge from `/staff/scan` at arrival and at a meal. Scan it again at the same meal to confirm the duplicate message.
3. Submit a request as the hacker at `/mentor-request`. Claim and resolve it as a mentor at `/mentor`, then check the status and rating as the hacker.
4. Check the organizer's mentor summary at `/mentor/summary`.

Use the deployed HTTPS URL to test a phone camera. A phone on the same Wi-Fi
can open the dev server's Network URL for manual pass-code entry over HTTP.

## Google sign-in

1. Create a Web application OAuth client in Google Cloud. Use the callback URL shown in Supabase Authentication → Providers → Google as the authorized redirect URI (`https://<project-ref>.supabase.co/auth/v1/callback`).
2. Enable Google in Supabase and save the client ID and secret there. Keep the secret out of the frontend and repository.
3. In Supabase Authentication → URL Configuration, add `http://localhost:3000/auth/callback` and the equivalent HTTPS URL on your deployed domain to Redirect URLs.
4. With `SIGNUP_ENABLED=true`, open Apply now in a private window, continue with Google and verify you return to /apply. The app hides Google when signup is closed because first-time Google sign-in creates an account. Disable new signups in Supabase too for invite-only access.

### Hacker application confirmations

Set server-only `RESEND_API_KEY` and `APPLICATION_EMAIL_FROM` (a verified Resend
sender) in the deployment environment and redeploy. Without both settings,
submissions still succeed and the server logs a warning. Delivery failures are
logged without addresses. There is no automatic retry or historical mailing.

The existing Supabase JSONB column stores the university address in
`responses.email` and the optional address in `responses.personalEmail`.
No migration or backfill is required. For consented sponsor packets use only
the university address. Confirmations prefer the personal address and fall
back to the university address. Drafts and internal decisions never send mail.
