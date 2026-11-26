# Login gate, resources page and feedback form: setup

Announcement management and account-backed check-ins share this Supabase login.
See [announcements setup](announcements.md) for schema selection,
roles, and QR setup. `/announcements` stays public; checking in requires sign-in.
Existing application, resources, signup, and password-reset flows are preserved.

For phone testing, open the dev server's Network URL on the same Wi-Fi.
`next.config.mjs` allows this computer's local IPv4 addresses for development
scripts and hot reload. Restart `npm run dev` after changing networks. If the
page loads but buttons do nothing, restart the server and reload the phone page
so its JavaScript is fetched again. Camera scanning requires HTTPS; manual pass
entry is available when testing over a local HTTP address.

For a new Supabase project, run `supabase/schema.sql` once in the SQL editor. It
includes feedback, announcements, personal QR passes, and organizer attendance.
For a project using the original schema, run only
`supabase/migrations/202611250001_legacy_upgrade.sql` instead. It preserves
existing data and replaces self-check-in. Do not apply both setup paths.
## 1. Install the packages

```bash
pnpm add @supabase/supabase-js @supabase/ssr
```

## 2. Copy the files in

Copy every file from this folder into the repo, keeping the same folder paths. `proxy.ts` goes at the top level, next to `package.json`. (Next.js 16 calls this file `proxy.ts`. On Next.js 15 or older, rename it to `middleware.ts` and rename the function to `middleware`.)

## 3. Set up Supabase

1. Create a free project at supabase.com.
2. In **Project Settings > API**, copy the project URL and the publishable key (an older project may call it the anon key; either works).
3. Open **SQL Editor**, paste in `supabase/schema.sql` and run it.
4. In **Authentication > URL Configuration**, set **Site URL** to the production URL (https://hookem-rho.vercel.app) and add `http://localhost:3000/**` to the redirect URLs.
5. In **Authentication > Email Templates > Confirm signup**, change the link to:
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
   Only needed if signup is turned on.

## 4. Add the environment variables

Copy `.env.example` to `.env.local` and fill in the two Supabase values.

## 6. Create accounts and organizers

- **If signup is on:** people create accounts from the login page.
- **If accepted hackers get emailed login details instead:** leave `SIGNUP_ENABLED=false` and create users in Supabase under **Authentication > Users > Add user**.
- **Organizers:** open the user in the dashboard and set their **app metadata** to `{"role": "organizer"}`. Organizers can read feedback; nobody else can. The same role can protect organizer pages later (TC08).

Read feedback in the Supabase dashboard under **Table Editor > feedback**.
