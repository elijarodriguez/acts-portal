# A.C.T.S. Member Portal

Local, server-rendered member portal for the Alliance of Christian Teams in Saudi Arabia (A.C.T.S.). The project uses Node.js, native HTTP routing, SQLite for local development, and signed external video storage support for production.

## Requirements

- Node.js 22 or newer

## Run locally

```text
node server.js
```

Open <http://localhost:3000>.

The application uses `data.db` by default. To start with a fresh local database, stop the server and delete `data.db` before running it again. This removes local development data and should not be used casually with important data.

## Test

Run the complete test suite:

```text
npm test
```

Run the security and authorization suite:

```text
npm run test:security
```

GitHub Actions runs JavaScript syntax checks and the security/authorization suite on every push and pull request.

## Local accounts

These accounts are for local development only. The shared password is `Local-pass-123`.

- `main@example.local` — main administrator
- `admin1@example.local` through `admin15@example.local` — placeholder group administrators

The seed creates 15 placeholder groups. Existing databases are preserved; seed data is only created when the groups table is empty.

## Current workflows

### Members

- Join only through a secure invitation link or invitation QR code.
- Register with name, email, and password; the invitation assigns the group automatically.
- Wait for approval by the assigned group administrator.
- Log in only after approval.
- View group-specific Home, News, About, Check in, Course, and Profile pages.
- See a highlighted latest-announcement notification on Home.
- Continue the 22-session course from a clear next-action button.
- View the next schedule entry and latest group announcement on Home.
- Re-apply after an account is removed or rejected.

The Profile page is currently read-only. Check in and Course pages are present as placeholders for later implementation.

### Group administrators

- Review and approve/reject requests for their own group.
- View approved members, including contact, join date, and status.
- Remove members with a confirmation step.
- Create, edit, and delete group announcements and schedule entries.
- Create invitation links or QR codes with seven-day expiration and configurable usage limits.
- Cancel invitations and review invitation history.
- Use responsive Requests, Attendance, Announcements, Schedule, and Members navigation.

Attendance and QR check-in are implemented. Services are group-scoped, QR tokens are valid for 30 minutes, and attendance is validated server-side.

### Main administrator

- View group-level member, pending-request, and news totals.
- Promote an existing approved member to group administrator.
- Create invitations for any group, including the first leader of a group.
- Keep the promoted member in their existing group with the same account and password.
- View the append-only audit log.

Multiple group administrators are supported. Administrator removal/reassignment is planned for a later phase.

## Security currently implemented

- Salted `scrypt` password hashing.
- HTTP-only, `SameSite=Lax` sessions with expiration.
- Failed-login lockout after repeated incorrect passwords.
- CSRF tokens for authenticated state-changing requests.
- Server-side role and group authorization checks.
- Group isolation for members, requests, announcements, and schedules.
- Immediate session invalidation when a member is removed.
- Escaped user-generated HTML output.
- Append-only audit records protected by SQLite triggers.
- `noindex`, clickjacking, and content-sniffing protections.
- Neutral public sign-in page with no open sign-up button or group list.
- Hashed, expiring, limited-use, revocable invitation tokens with audit events.
- Database indexes for common group, news, session, and audit queries.

Administrator two-factor authentication is planned for a later production-readiness phase.

## Project structure

- `server.js` — HTTP routes and application workflows
- `auth.js` — password, session, login-attempt, and CSRF helpers
- `db.js` — SQLite setup, migrations, indexes, and local seed data
- `views.js` — shared HTML layout and navigation helpers
- `public/style.css` — shared responsive styling
- `acts_logo.png` — A.C.T.S. logo asset
- `server.test.js` — integration, security, and authorization tests
- `.github/workflows/test.yml` — CI syntax and security test workflow
- `ROADMAP_TODO.md` — implementation checklist
- `CODEX_PROJECT_CONTEXT.md` — project requirements and design context

## Current limitations and next phases

- QR attendance and 30-minute QR tokens are implemented and covered by security tests.
- Course sessions, sequential video progression, protected playback, downloads, and the Main Admin course editor are implemented. Members explicitly mark sessions finished; course-session QR codes are intentionally not used.
- Production video storage supports signed Supabase Storage URLs; actual production upload and bucket configuration remain deployment tasks.
- Certificates are implemented as protected PDF downloads after all 22 sessions are finished.
- Administrator two-factor authentication is not implemented.
- Password reset and member deletion-request workflows are not implemented.
- Permanent versus soft deletion for announcements and schedules still requires confirmation.
- Official group names, course content, video hosting, and certificate wording are still client dependencies.

See [ROADMAP_TODO.md](ROADMAP_TODO.md) for the phased implementation plan.

Note: Supabase/Postgres schema and deployment configuration are prepared, but the application still uses SQLite locally and the production Postgres data-access migration is not complete.

## Production admin setup

With `NODE_ENV=production`, demo accounts are disabled and no demo logins are created. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12 or more characters) in Render; the main admin is created at startup when none exists. Local demo accounts require development mode.

## Database

SQLite (`data.db`) is used by default. To use Supabase Postgres set `DB_PROVIDER=postgres` and `DATABASE_URL` to the **Session pooler** connection string (port 5432). Tables are created automatically in a `portal` schema. `supabase/schema.sql` and `rls.sql` are not used by the app. To run the tests on Postgres, set `TEST_DATABASE_URL` to a local, disposable database.
