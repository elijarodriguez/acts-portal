# A.C.T.S. Production Deployment Checklist

## Recommended hosting

- [ ] Deploy the Node.js application as a Render web service.
- [ ] Use Supabase Postgres for production relational data.
- [ ] Use a private Supabase Storage bucket for course videos.
- [ ] Use Resend for transactional email.
- [ ] Use Vercel only if the frontend is later separated from the Node.js server.

## Before deployment

- [ ] Replace SQLite access with a Postgres data-access layer.
- [ ] Migrate users, groups, sessions, news, services, attendance, audit, course sessions, and progress data.
- [ ] Replace local `storage.js` file access with Supabase Storage signed URLs.
- [ ] Keep videos in a private bucket; never expose public video URLs.
- [ ] Configure production environment variables and secrets.
- [ ] Configure `PUBLIC_URL` to the real HTTPS domain.
- [ ] Configure secure production cookies.
- [ ] Configure Resend sender-domain verification and email templates.

## Security and operations

- [ ] Enable HTTPS and verify secure cookies.
- [ ] Configure production rate limiting.
- [ ] Configure database backups and recovery testing.
- [ ] Configure application error logging and monitoring.
- [ ] Rotate API keys and signing keys safely.
- [ ] Confirm Supabase Row Level Security policies for storage and data access.
- [ ] Run the complete GitHub Actions test suite after migration.
- [ ] Test QR links from an external network and mobile device.

## Launch verification

- [ ] Pilot with one group.
- [ ] Verify member approval and removal workflows.
- [ ] Verify group isolation.
- [ ] Verify QR attendance and course QR access.
- [ ] Verify signed video playback and finished-session downloads.
- [ ] Verify Resend emails.
- [ ] Review accessibility and responsive behavior on real devices.
- [ ] Confirm client approval before expanding to all 15 groups.
