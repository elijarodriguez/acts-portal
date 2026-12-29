# A.C.T.S. Member Portal

A.C.T.S. Member Portal is a private, responsive web application developed for the **Alliance of Christian Teams in Saudi Arabia (A.C.T.S.)**. It provides a centralized platform for member registration, account approval, attendance tracking, church announcements, schedules, and online course management.

The portal supports members, group administrators, and a main administrator through role-based access and group-specific permissions.

## Features

### Member Management and Registration
- Invitation-based member registration.
- Secure invitation links and QR codes.
- Administrator approval and rejection of registration requests.
- Registration application status tracking through a private link.
- Status links expire after 14 days.
- Members can check whether their applications are pending, approved, or rejected.
- Approved members can proceed to sign in.

### Member Dashboard
- Personalized member dashboard.
- Group-specific announcements and schedules.
- Latest announcement notifications.
- Course progress overview.
- Responsive navigation for mobile and desktop.

### Attendance Management
- Group-specific service and attendance management.
- Automatically generated QR codes for attendance.
- Server-side QR token validation.
- Time-limited QR codes.
- Attendance records and check-in monitoring.
- Manual attendance management by authorized administrators.

### Online Course Management
- 22 sequential learning sessions.
- Session progression and completion tracking.
- Locked sessions until prerequisites are completed.
- Video playback and protected downloads.
- Course completion tracking.
- Automatic Certificate of Completion generation after all 22 sessions are completed.

### Announcements and Schedules
- Create, edit, and delete group announcements.
- Create, edit, and delete schedule entries.
- Group-specific content visibility.

### Administrator Management

**Group Administrator**
- Review registration requests for their assigned group.
- Approve or reject members.
- Manage group members.
- Manage attendance and services.
- Manage announcements and schedules.
- Create and manage invitations.

**Main Administrator**
- View overall group statistics.
- Monitor member and pending-request totals.
- Promote approved members to group administrators.
- Create invitations for different groups.
- Review administrator activity through the audit log.
- Manage course sessions.

## Security

Security and access control are important parts of the application.

Implemented security measures include:

- Salted `scrypt` password hashing.
- HTTP-only session cookies.
- Session expiration.
- Failed-login protection and lockout.
- CSRF protection for authenticated state-changing requests.
- Server-side role and group authorization.
- Group-level data isolation.
- Immediate session invalidation when a member is removed.
- Escaped user-generated HTML output.
- Append-only audit records.
- Hashed and expiring invitation tokens.
- Hashed registration-status tokens.
- Rate limiting for registration-status checks.
- Registration-status links do not grant authenticated access to protected pages.
- Security and authorization automated tests.

Administrator two-factor authentication remains a planned security improvement.

## Technology Stack

| Component | Technology |
|---|---|
| Runtime | Node.js 22+ |
| Backend | Native Node.js HTTP routing |
| Frontend | Server-rendered HTML, CSS, JavaScript |
| Local Database | SQLite |
| PostgreSQL Support | PostgreSQL / Supabase integration in progress |
| Authentication | Session-based authentication |
| Password Security | Node.js `scrypt` |
| QR Code Generation | `qrcode` |
| PDF Certificates | PDFKit |
| Hosting | Render |
| CI / Testing | GitHub Actions, Node.js test runner |

## Getting Started

### Requirements
- Node.js version 22 or newer
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/elijarodriguez/acts-portal.git
```

Navigate into the project directory:

```bash
cd acts-portal
```

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

Open the application in your browser:

```text
http://localhost:3000
```

The application uses `data.db` as its default local SQLite database.

**Important:** Deleting `data.db` resets local development data. Do not delete it if it contains data you need.

## Development Accounts

The following accounts are intended for local development only.

| Account | Role |
|---|---|
| `main@example.local` | Main Administrator |
| `admin1@example.local` – `admin15@example.local` | Placeholder Group Administrators |

Shared local development password:

```text
Local-pass-123
```

Do not use these demo credentials in production.

Production mode disables demo accounts.

## Environment Configuration

Production deployment requires appropriate environment variables and secrets.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Application environment |
| `PORT` | Application listening port |
| `ADMIN_EMAIL` | Initial main administrator email |
| `ADMIN_PASSWORD` | Initial main administrator password |
| `PUBLIC_URL` | Public HTTPS application URL |
| `DB_PROVIDER` | Database provider selection |
| `DATABASE_URL` | PostgreSQL connection string |
| `TEST_DATABASE_URL` | Disposable PostgreSQL database for integration testing |

Never commit `.env` files, passwords, database credentials, or API secrets to GitHub.

For production configuration, refer to `DEPLOYMENT_CHECKLIST.md` and `PRODUCTION_MIGRATION.md`.

## Testing

Run the complete test suite:

```bash
npm test
```

Run the security and authorization tests:

```bash
npm run test:security
```

GitHub Actions runs automated syntax checks and security/authorization tests on pushes and pull requests.

## Project Structure

```text
acts-portal/
│
├── .github/
│   └── workflows/
│       └── test.yml
│
├── lib/
│   └── mailer.js
│
├── public/
│   └── style.css
│
├── routes/
│   ├── accounts.js
│   └── invites.js
│
├── supabase/
│   └── rls.sql
│
├── auth.js
├── config.js
├── db.js
├── pg-db.js
├── server.js
├── server.test.js
├── views.js
├── package.json
│
├── CODEX_PROJECT_CONTEXT.md
├── ACTS_FRONTEND_DESIGN_GUIDELINES.md
├── DEPLOYMENT_CHECKLIST.md
├── PRODUCTION_MIGRATION.md
└── ROADMAP_TODO.md
```

*This is a high-level project structure; additional files and directories may exist.*

## Deployment

The application is configured for deployment using Render.

Production deployment requires:
- Correct environment variables.
- Secure administrator credentials.
- HTTPS configuration.
- Database configuration and migration verification.
- Appropriate storage configuration for course videos.
- Production security testing.
- Backup and recovery planning.

Refer to `DEPLOYMENT_CHECKLIST.md` before making production changes.

## Current Development Notes

- Registration application status tracking has been added.
- Members can revisit their private status link until it expires.
- QR attendance and group-level authorization are implemented.
- Sequential course progression and certificate generation are implemented.
- PostgreSQL/Supabase production migration and configuration should be verified before treating the database migration as complete.
- Administrator two-factor authentication and password reset are planned improvements.

See `ROADMAP_TODO.md` for ongoing development tasks.

## Project Repository

GitHub: https://github.com/elijarodriguez/acts-portal

**Developed for the Alliance of Christian Teams in Saudi Arabia (A.C.T.S.).**
