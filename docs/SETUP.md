# Hackathon setup

Use Node.js 22 or newer. Run `npm ci`, copy `.env.example` to `.env.local`,
and fill in the Supabase project URL and publishable key from your project settings.
Set the same values in your deployment environment.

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
`SIGNUP_ENABLED=true`, enable Supabase Auth signup, and configure the confirmation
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

## Event-day check

1. Sign in as an organizer and create an arrival station and one station per meal at `/staff/stations`.
2. Open `/my-qr` as a hacker. Scan the badge from `/staff/scan` at arrival and at a meal. Scan it again at the same meal to confirm the duplicate message.
3. Submit a request as the hacker at `/mentor-request`. Claim and resolve it as a mentor at `/mentor`, then check the status and rating as the hacker.
4. Check the organizer's mentor summary at `/mentor/summary`.

Use the deployed HTTPS URL to test a phone camera. A phone on the same Wi-Fi
can open the dev server's Network URL for manual pass-code entry over HTTP.
