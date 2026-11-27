# Station check-in: arrival, meals and sessions

Staff pick a station, then scan each hacker's **My QR pass**. One row is saved per
hacker per station, so a hacker can't be served twice. This builds on the personal
QR passes in [user-qr.md](user-qr.md) and follows that guide: a feature-specific
database function resolves the pass and writes the row in one transaction.

## Set up the database

- **New project:** `supabase/schema.sql` already includes stations. Run it once.
- **Existing project** (already ran `schema.sql` or the legacy upgrade): run these three files, in order,
  in the Supabase SQL editor. Both are safe to run twice.
  1. `supabase/migrations/202611260001_stations.sql`
  2. `supabase/migrations/202611260002_station_admin.sql` (the check-in list and Unmark)
  3. `supabase/migrations/202611260003_station_tools.sql` (the unmark log, station admin and CSV export)

It adds `stations`, `station_check_ins`, `record_station_check_in(station, pass)`,
`station_totals()`, `station_attendees(station)`, `remove_station_check_in(station, user)`,
`station_unmark_log()`, `save_station(...)`, `delete_station(...)`, `station_export(station)` and the
`station_check_in_removals` log table. Attendees can read the schedule and their own check-ins. Nobody can
write to either table directly.

## Add stations

Use **Manage stations** (`/staff/stations`, linked from the scan page) to add, edit or delete stations.
Times are entered in Austin time, whatever time zone the computer is in. Deleting a station also deletes
its check-ins, so the screen asks for confirmation and shows the count; download the CSV first if you need a record.

To add many at once you can still use SQL. The times below are an **example**; replace them with the real
schedule. `type` is `arrival`, `meal` or `session`.

```sql
insert into public.stations (type, name, starts_at, ends_at) values
  ('arrival', 'Arrival check-in', '2026-12-05 08:00 America/Chicago', '2026-12-05 11:00 America/Chicago'),
  ('meal',    'Saturday lunch',   '2026-12-05 12:00 America/Chicago', '2026-12-05 14:00 America/Chicago'),
  ('session', 'Intro workshop',   '2026-12-05 15:00 America/Chicago', '2026-12-05 16:00 America/Chicago');
```

The window is shown to staff and hackers. It is not enforced, so a late scan still works.

## Scan

Organizers and admins open **Station check-in** on `/announcements`, or go to `/staff/scan`.

1. Choose the station. Stations are grouped by day (Saturday, Sunday) and ordered by start time, with the
   type (Arrival, Meal, Session) on each card. Each card shows how many hackers have been scanned there.
2. Tap **Scan badges** and scan a hacker's My QR pass (or type the pass code).
3. The result shows the hacker's name:
   - **Green:** recorded (`OK to serve` for meals).
   - **Red:** repeat (`Already ate`, `Already checked in`, `Already counted`) with the time of the first scan.
   - **Red message under the camera:** the pass or station was not valid.
4. Tap **Scan next pass**. The totals on the cards update after every scan.

For meals, check that the name on screen matches the person in front of you before serving.

## See who's checked in, and unmark

Tap **See who's checked in** under any station to list everyone scanned there, newest first, with the
time and who scanned them. Use the filter box to find someone by name or email. **Unmark** removes
the check-in after a confirmation, for example after a scan by mistake. The count on the card drops,
the hacker can be scanned again, and the check mark disappears from their My QR page (that page
refreshes itself every 30 seconds, or on reload). Each unmark is saved in an audit log (who, which station,
when, and the original scan time), shown under **Recent unmarks** on the Manage stations page.

## Download check-ins (CSV)

**Download all check-ins (CSV)** on the scan page exports every station. **Download CSV** in a station's
check-in list, or on its row in Manage stations, exports just that station. One row per check-in:
station, type, station start, attendee, email, scanned at, and scanned by, with times in Austin time.
Open it in Excel or Google Sheets and use a pivot table for per-hacker engagement totals. Names that
start with `=`, `+`, `-` or `@` are prefixed with an apostrophe so spreadsheets don't run them as formulas.
Supabase returns at most 1,000 rows per request, so the export reads in pages of 500.

## What hackers see

`/my-qr` lists arrival, meals and sessions with a check mark and the time once they've been
scanned, plus **Sessions attended: N of M**. Only sessions count toward engagement.

## Not built yet

- **Hacker-mode toggle.** The hacker list is on `/my-qr`, which only attendee accounts can open.
  Wrap it in Hrishi's hacker-mode flag when that lands.
- **Workshops scanned by the hacker.** The task description had hackers scan a rotating event
  QR themselves. The current design removes self-scan on purpose (see user-qr.md), so sessions
  are scanned by staff here. Decide with Hrishi whether to add self-scan back.

## Tests

`pnpm test:stations` runs the unit tests and loads `supabase/schema.sql` into an embedded
PostgreSQL to check roles, duplicate scans and attendee privacy.
