# Local application database

Run with Node.js 24. `npm run db:init` creates `data/applications.sqlite` using
`database/schema.sql`. The API also initializes it automatically on first use.
Run `npm run test:db` for persistence, isolation, validation, and submission-lock tests.
With the dev server running on port 3000, `npm run test:api` checks the real endpoints
and removes its own synthetic test application afterward.

The portal now saves through `/api/application` to SQLite. Each row holds answers,
status, server timestamps, and a résumé BLOB. The database stays outside `public/`
and is excluded from Git. There is no sample applicant data in the main database.

An HTTP-only browser cookie identifies the current applicant for this local
prototype; only its hash is stored in the database. Application IDs are not access
tokens. Clearing cookies loses access until account authentication is added.
This is not a replacement for the planned account system.

Existing browser-only applications are imported once when no server application
exists. Subsequent text drafts also keep a best-effort IndexedDB backup. The server
is authoritative: failed server saves are shown as failures, and submitted records
cannot be edited or submitted again.

For Supabase later, replace the server persistence implementation, connect ownership
to authenticated user IDs, and move résumé files to private object storage. The form
and its repository interface can remain. SQLite-specific schema details will need
Postgres migrations. This local disk setup is for development, not ephemeral hosting.

## Organizer review prototype

Open `/organizer-review` directly; it is not linked from public navigation. In local
development the shared password defaults to `priscilla`. To override it, set
`ORGANIZER_REVIEW_PASSWORD` in `.env.local` and restart the dev server. Production
requires this environment variable (see `.env.example`). Sessions last eight hours,
are stored as hashes, and are revoked on sign-out. Every review API and résumé
download checks the organizer session on the server.

Only submitted applications appear. Search and filter the list, open an applicant,
download their résumé, and save an internal Accepted, Waitlisted, or Rejected
decision. Private decisions live in `application_reviews`; changes are appended to
`review_history`. The applicant still sees Submitted, and no email is sent.
Existing application rows are preserved when the new tables are created.

This shared password identifies the reviewer only as "Shared organizer". Individual
reviewer accounts, publishing, and applicant decision views are later pieces.
