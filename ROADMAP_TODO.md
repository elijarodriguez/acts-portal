# A.C.T.S. Member Portal Roadmap

Use this file as the project implementation checklist. Complete tasks in order, update `[ ]` to `[x]` when verified, and do not begin a later phase until the previous phase's completion criteria are satisfied.

## Phase 0 — Requirements and foundation

### Requirement decisions

- [ ] Confirm whether registration accepts email only or phone/email.
- [ ] Confirm official names and details of all 15 groups.
- [ ] Confirm the main administrator and group administrators.
- [ ] Confirm the administrator two-factor authentication method.
- [ ] Confirm the official course title and certificate wording.
- [ ] Obtain the 22 session titles and video files.
- [ ] Confirm video storage/hosting.
- [ ] Confirm attendance correction rules and allowed reasons.
- [ ] Confirm schedule timezone and recurrence requirements.
- [ ] Confirm member data-deletion and retention policy.

### Security and data foundation

- [ ] Add CSRF protection to state-changing forms.
- [ ] Add database foreign keys and validation constraints.
- [ ] Add expired-session cleanup.
- [ ] Improve login rate limiting.
- [ ] Establish safe database migration conventions.
- [ ] Expand authorization and security tests.

## Phase 1 — Member and group-admin baseline

### Member navigation and layout

- [ ] Add Home, Check in, Course, Profile, and About navigation.
- [ ] Preserve responsive bottom navigation on mobile.
- [ ] Confirm desktop layout behavior.
- [ ] Match the mockup colors, spacing, cards, typography, and navigation.
- [ ] Correct visible character-encoding issues.

### Member home

- [ ] Display the member's name in the greeting.
- [ ] Add a next-service card with date, time, and venue.
- [ ] Display the latest group announcement.
- [ ] Add the course progress card when course data exists.
- [ ] Keep all content scoped to the member's group.
- [ ] Keep the A.C.T.S. philosophy card.

### Member profile

- [ ] Add the Profile page.
- [ ] Confirm whether profile data is read-only or editable.
- [ ] Display only approved member information.
- [ ] Reserve the certificate area for Phase 4.

### Group-admin navigation

- [ ] Add Requests, Attendance, Announcements, Schedule, and Members navigation.
- [ ] Add responsive behavior for smaller screens.
- [ ] Keep all admin queries filtered by assigned group.

### Requests

- [ ] Display member name, contact, and request date.
- [ ] Display the approved-member count.
- [ ] Keep approve/reject actions group-scoped.
- [ ] Record actor and timestamp for decisions.
- [ ] Add cross-group approval tests.

### Members

- [ ] Display name, contact, join date, and status.
- [ ] Keep the list restricted to the admin's group.
- [ ] Require confirmation before removal.
- [ ] Invalidate removed-member sessions immediately.
- [ ] Preserve future historical attendance/course records after removal.
- [ ] Add cross-group member-access tests.

### Schedule and announcements

- [ ] Decide whether schedule entries and attendance-enabled services are separate concepts.
- [ ] Keep current schedule behavior working.
- [ ] Ensure Home selects the correct upcoming schedule entry.
- [ ] Confirm timezone behavior.
- [ ] Keep announcements group-scoped for create, edit, and delete.
- [ ] Match the announcement layout to the mockups.
- [ ] Decide whether deleted content is soft-deleted or permanently deleted.

### Audit and security

- [ ] Add a main-admin audit-log page.
- [ ] Show actor, action, target/detail, and timestamp.
- [ ] Keep audit records append-only.
- [ ] Add CSRF tokens to every state-changing form.
- [ ] Add authorization tests for every admin route.
- [ ] Add indexes for group/status/news queries.

### Phase 1 completion criteria

- [ ] Member navigation matches the baseline requirements.
- [ ] Member Home content is group-specific.
- [ ] Group-admin navigation matches the baseline requirements.
- [ ] Requests and Members screens match the requirements.
- [ ] Announcements and schedules remain functional.
- [ ] Removal immediately blocks access.
- [ ] Audit actions are recorded and viewable by the main administrator.
- [ ] CSRF and authorization tests pass.
- [ ] No existing working feature was removed.
- [ ] Existing data remains usable after migrations.

## Phase 2 — Attendance and QR check-in

- [ ] Create group-scoped services.
- [ ] Store service name, date, time, venue, and group.
- [ ] Generate unpredictable QR tokens.
- [ ] Rotate QR tokens every few minutes.
- [ ] Expire old tokens.
- [ ] Prevent token replay.
- [ ] Validate tokens server-side.
- [ ] Verify member approval and group membership.
- [ ] Add the member Check in page.
- [ ] Add QR scanning support.
- [ ] Display recent attendance.
- [ ] Add the admin attendance dashboard.
- [ ] Display live or refreshed check-in totals.
- [ ] Allow manual present/absent changes.
- [ ] Require a reason for manual changes.
- [ ] Preserve original attendance history.
- [ ] Log every manual attendance change.
- [ ] Support printed-code/manual fallback.
- [ ] Test cross-group, expired-token, and replay scenarios.

## Phase 3 — Course and progression

- [ ] Create exactly 22 ordered course sessions.
- [ ] Store session titles and video metadata.
- [ ] Add main-admin course settings.
- [ ] Upload and replace videos.
- [ ] Protect video access.
- [ ] Add the member course list.
- [ ] Show completed, open, and locked states.
- [ ] Unlock sessions sequentially.
- [ ] Explain why locked sessions are unavailable.
- [ ] Add video playback.
- [ ] Track progress per member and session.
- [ ] Implement the 90% completion rule.
- [ ] Handle pause, refresh, seeking, and repeated viewing.
- [ ] Allow rewatching completed sessions.
- [ ] Allow downloads for sessions the member can open.
- [ ] Test completion manipulation and unauthorized access.

## Phase 4 — Certificates

- [ ] Confirm official course title and certificate wording.
- [ ] Detect completion of all 22 sessions.
- [ ] Generate one unique certificate per completed member.
- [ ] Store the certificate reference number and completion date.
- [ ] Generate a PDF.
- [ ] Protect certificate downloads.
- [ ] Allow members to download certificates later.
- [ ] Add the main-admin Certificates page.
- [ ] Test that incomplete members cannot obtain certificates.
- [ ] Test repeated certificate requests.

## Phase 5 — Main administration and production readiness

- [ ] Expand the overview to all 16 groups.
- [ ] Add member totals.
- [ ] Add attendance summaries.
- [ ] Add course-progress summaries.
- [ ] Keep private announcement text out of the overview.
- [ ] Add group-admin removal/reassignment if required.
- [ ] Show administrator verification status.
- [ ] Complete Course settings.
- [ ] Complete the Certificates page.
- [ ] Complete Audit log filters and views.
- [ ] Enforce administrator two-factor authentication.
- [ ] Configure HTTPS deployment.
- [ ] Configure backups and recovery.
- [ ] Configure protected media storage.
- [ ] Configure production rate limiting.
- [ ] Perform accessibility and responsive reviews.
- [ ] Perform security testing.
- [ ] Pilot with one group.
- [ ] Review pilot feedback.
- [ ] Decide whether to expand to all groups.

## Current recommended next task

- [ ] Approve the Phase 1 scope.
- [ ] Confirm the registration contact method.
- [ ] Confirm whether schedule entries and attendance services are separate.
- [ ] Confirm the deletion policy for announcements and schedules.
- [ ] Begin Phase 1 with navigation and baseline member/admin screens.

