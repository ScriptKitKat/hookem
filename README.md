# hookem

This is a [Next.js](https://nextjs.org) project bootstrapped with [v0](https://v0.app).

## Built with v0

This repository is linked to a [v0](https://v0.app) project. You can continue developing by visiting the link below -- start new chats to make changes, and v0 will push commits directly to this repo. Every merge to `main` will automatically deploy.

[Continue working on v0 →](https://v0.app/chat/projects/prj_gB7P6uemd46ANWAZ8ccIYXSExF7v)

## Getting started

Use Node.js 22 or newer. Install dependencies with `npm ci` or
`pnpm install --frozen-lockfile`, then follow [Supabase setup](docs/SETUP.md).
Run `npm run dev` and open [localhost:3000](http://localhost:3000).

## Hackathon operations

Open **Announcements** (`/announcements`) in the running app for the role-specific tools.

| Who | Where | What they do |
| --- | --- | --- |
| Applicant | `/apply` | Fill out the application and optionally upload a PDF résumé. |
| Organizer or admin | `/organizer-review` | Open Applications from Announcements to review submissions and download résumés. |
| Hacker | `/my-qr` | Show the same personal badge at arrival and meals, and see recorded check-ins. |
| Organizer or admin | `/staff/stations` | Set up the arrival station and a separate station for each meal. |
| Organizer or admin | `/staff/scan` | Pick a station and scan each hacker's badge. Repeat scans show the original check-in. |
| Hacker | `/mentor-request` | Request help, follow the status, and rate a resolved request. |
| Mentor | `/mentor` | Set up a profile, go available, and claim and resolve requests. |
| Organizer or admin | `/mentor/summary` | Review the open queue and mentor workload. |

See the [station guide](docs/stations.md), [announcement attendance guide](docs/announcements.md),
and [QR pass details](docs/user-qr.md).

Run `npm run typecheck`, `npm test`, and `npm run build` before deploying.
 