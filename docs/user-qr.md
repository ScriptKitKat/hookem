# Shared user QR passes

Personal passes are for attendees; organizer/admin accounts cannot retrieve or
replace them. Passes issued before promotion to a staff role cannot be resolved
while that role is active. The server page, action, and database enforce this.
Personal passes are independent of announcements. A pass contains a versioned,
opaque random identifier (`hookem:user:v1:` followed by 64 lowercase hex digits),
not an email, account UUID, session, or event ID. Users retrieve the same pass
across devices at `/my-qr`; replacing it invalidates all old images without
changing their account or feature records. A pass identifies a user only to an
authorized organizer. It cannot sign in, grant a role, or authorize a user write.

The token is stored in `private.user_qr_passes` so it can be retrieved again.
There are no direct client grants or RLS policies on that table. Only the owner
can retrieve/replace their pass through `get_my_qr_pass(p_rotate)`, which accepts
no target user ID. Anonymous callers cannot use any QR RPC.

## Reusing the scanner and identity

- `components/qr-scanner.tsx`: camera, manual entry, async request guard, success
  and failure handling, and a **Scan next pass** flow. Supply a title, description,
  and `onScan(code): Promise<QrScanResult>`. It imports no announcement types or
  actions. It performs no writes until the feature callback does so.
- `lib/user-qr.ts`: shared format validator and identity/result contracts. Format
  validation alone does not establish identity or authorize an operation.
- `lib/server/user-qr.ts`: `resolveUserQr(client, code)` uses the signed-in
  organizer's Supabase client for identity-only tools. The matching database RPC
  `resolve_user_qr(p_code)` returns `{ userId, displayName }` and makes no feature
  writes. Display names come from user metadata/email; use the immutable user ID
  for records and never a display name for authorization.
- `public.can_scan_user_qr()`: checks current protected account metadata for
  `organizer`/`admin`. It is independent of announcement permissions, even though
  the initial allowed roles are the same. The shared organizer-review password
  does not grant QR privileges.
- `private.resolve_user_qr(p_code)`: for transactional feature RPCs. It checks
  organizer authorization, validates and resolves the pass, and share-locks it
  until the operation completes. Pass replacement serializes with these writes.

For a new feature, create a feature-specific database RPC that checks the actor's
permissions and target resource, calls `private.resolve_user_qr`, and writes its
records in the same transaction. Never accept a client-resolved user ID as proof
of a scan. Scope records to the feature/resource, add uniqueness constraints for
idempotency, and store the operator and server timestamp. Apply RLS and revoke
direct client writes. For security-definer functions, fix `search_path`, qualify
objects, revoke default PUBLIC/anon execution, and grant only intended callers.

Attendance is one consumer: `record_event_attendance(p_event_id, p_user_qr)`
validates the event, resolves the attendee, and records the attendee and operator
atomically. Repeated scans preserve the original verified check-in. Self-scan
functions and event QR generation are removed by the upgrade migration.

These are reusable passes and can be copied or photographed. Organizers should
confirm the displayed attendee identity when necessary; the QR by itself does
not prove physical presence. Users can replace a compromised pass. No pass is
placed in a URL or sent to an external QR rendering service.
