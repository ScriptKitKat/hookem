# Login gate, resources page and feedback form: setup

Covers TC-A (login and signup gate), TC-B (Hackathon Resources) and TC-C (feedback form).
This was written without access to the repo, and has not been run or built yet.
Test it locally before opening a pull request.

## What each file does

| File | Task | Purpose |
| --- | --- | --- |
| `proxy.ts` | TC-A | Runs before every page. Sends visitors who aren't signed in to `/login`. |
| `lib/supabase/proxy.ts` | TC-A | Session check used by `proxy.ts`. The public pages list lives here. |
| `lib/supabase/server.ts` | TC-A, TC-C | Supabase client for server code. |
| `app/login/page.tsx`, `login-form.tsx`, `actions.ts` | TC-A | Login page, signup (behind a switch) and sign out. |
| `app/auth/confirm/route.ts` | TC-A | Handles the link in the signup confirmation email. |
| `components/sign-out-button.tsx` | TC-A | Sign out button for the nav. |
| `app/resources/page.tsx` | TC-B | Hackathon resources page. |
| `components/feedback-section.tsx`, `feedback-form.tsx` | TC-C | Feedback form for the bottom of the site. |
| `app/actions/feedback.ts` | TC-C | Saves feedback to the database. |
| `supabase/schema.sql` | TC-C | Creates the feedback table and its access rules. |
| `.env.example` | all | Names of the environment variables you need. |

This uses Supabase for both sign-in and the feedback database, so the team only has to set up one service. Check this choice with Hrishi before you merge.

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

Copy `.env.example` to `.env.local` and fill in the two Supabase values. Then add **all four** variables in Vercel under Project Settings > Environment Variables, and tick **Production and Preview**. Without them the site shows "Sign-in is not configured", which is also what could break Preview builds.

| Variable | What it does |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Connect the site to Supabase |
| `SIGNUP_ENABLED` | `true` shows "Create an account". Anything else keeps signup closed. |
| `FEEDBACK_ENABLED` | `true` shows the feedback form. Leave `false` until near the end of the event. |

After changing a variable in Vercel, redeploy so it takes effect.

## 5. Two edits to existing files

1. In `app/layout.tsx`, import `FeedbackSection` and add `<FeedbackSection />` right after `{children}`. It stays hidden until `FEEDBACK_ENABLED=true`, and only shows to signed-in users.
2. In the site's nav component, add a link to `/resources` labeled "Hackathon resources", and `<SignOutButton />` where you want it.

## 6. Create accounts and organizers

- **If signup is on:** people create accounts from the login page.
- **If accepted hackers get emailed login details instead:** leave `SIGNUP_ENABLED=false` and create users in Supabase under **Authentication > Users > Add user**.
- **Organizers:** open the user in the dashboard and set their **app metadata** to `{"role": "organizer"}`. Organizers can read feedback; nobody else can. The same role can protect organizer pages later (TC08).

Read feedback in the Supabase dashboard under **Table Editor > feedback**.

## 7. Test before the pull request

1. In a private window, open the site. You should land on `/login`, and typing any other URL should do the same.
2. Sign in with a test user. You should reach the home page.
3. Open `/resources`. The four steps show, and the videos section says none yet.
4. Set `FEEDBACK_ENABLED=true` locally and restart `pnpm dev`. The form should show for a signed-in user and be gone when you set it back to `false`. Send one and check that it appears in the table.
5. Sign out. You should return to `/login`.

## Suggested branches

1. `login-gate`: `proxy.ts`, `lib/supabase/*`, `app/login/*`, `app/auth/*`, sign-out button, `.env.example`
2. `resources-page`: `app/resources/page.tsx` plus the nav link
3. `feedback-form`: `components/feedback-*`, `app/actions/feedback.ts`, `supabase/schema.sql`, the layout edit. Start this after `login-gate` is merged, since it uses the same Supabase files.

## Open decisions for the team

- Signup versus emailed credentials (the switch handles both).
- Whether `/resources` should be public. If so, add `'/resources'` to `PUBLIC_PATHS` in `lib/supabase/proxy.ts`.
- Real intro videos: add YouTube IDs to `introVideos` in `app/resources/page.tsx`.
