# A.C.T.S. Member Portal Roadmap

Use this file as the project implementation checklist. Complete tasks in order, update `[ ]` to `[x]` when verified, and do not begin a later phase until the previous phase's completion criteria are satisfied.

## Phase 0 — Requirements and foundation

### Requirement decisions

- [x] Confirm whether registration accepts email only or phone/email. Email only.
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
- [x] Establish safe database migration conventions.
- [x] Expand authorization and security tests.

## Phase 1 — Member and group-admin baseline

### Member navigation and layout

- [x] Add Home, Check in, Course, Profile, and About navigation.
- [x] Preserve responsive bottom navigation on mobile.
- [x] Confirm desktop layout behavior.
- [x] Match the mockup colors, spacing, cards, typography, and navigation.
- [x] Correct visible character-encoding issues.

### Member home

- [x] Display the member's name in the greeting.
- [x] Add a next-service card with date, time, and venue.
- [x] Display the latest group announcement.
- [ ] Add the course progress card when course data exists.
- [x] Keep all content scoped to the member's group.
- [x] Keep the A.C.T.S. philosophy card.

### Member profile

- [x] Add the Profile page.
- [x] Confirm whether profile data is read-only or editable. Profile data is read-only.
- [x] Display only approved member information.
- [x] Reserve the certificate area for Phase 4.

### Group-admin navigation

- [x] Add Requests, Attendance, Announcements, Schedule, and Members navigation.
- [x] Add responsive behavior for smaller screens.
- [x] Keep all admin queries filtered by assigned group.

### Requests

- [x] Display member name, contact, and request date.
- [x] Display the approved-member count.
- [x] Keep approve/reject actions group-scoped.
- [x] Record actor and timestamp for decisions.
- [x] Add cross-group approval tests.

### Members

- [x] Display name, contact, join date, and status.
- [x] Keep the list restricted to the admin's group.
- [x] Require confirmation before removal.
- [x] Invalidate removed-member sessions immediately.
- [x] Preserve future historical attendance/course records after removal. Members are marked removed; existing attendance rows are retained.
- [x] Add cross-group member-access tests.

### Schedule and announcements

- [x] Decide whether schedule entries and attendance-enabled services are separate concepts. They are separate concepts.
- [x] Keep current schedule behavior working.
- [x] Ensure Home selects the correct upcoming schedule entry.
- [x] Confirm timezone behavior. Current default is Saudi Arabia time (`Asia/Riyadh`).
- [x] Keep announcements group-scoped for create, edit, and delete.
- [x] Match the announcement layout to the mockups.
- [ ] Decide whether deleted content is soft-deleted or permanently deleted. Pending explicit confirmation.

### Audit and security

- [x] Add a main-admin audit-log page.
- [x] Show actor, action, target/detail, and timestamp.
- [x] Keep audit records append-only.
- [x] Add CSRF tokens to every state-changing form.
- [x] Add authorization tests for every admin route.
- [x] Add indexes for group/status/news queries.

### Phase 1 completion criteria

- [x] Member navigation matches the baseline requirements.
- [x] Member Home content is group-specific.
- [x] Group-admin navigation matches the baseline requirements.
- [x] Requests and Members screens match the requirements.
- [x] Announcements and schedules remain functional.
- [x] Removal immediately blocks access.
- [x] Audit actions are recorded and viewable by the main administrator.
- [x] CSRF and authorization tests pass in CI.
- [x] No existing working feature was removed.
- [x] Existing data remains usable after migrations.

## Phase 2 — Attendance and QR check-in

- [x] Create group-scoped services.
- [x] Store service name, date, time, venue, and group.
- [x] Generate unpredictable QR tokens.
- [x] Use 30-minute QR token validity. Shorter rotation is not currently required.
- [x] Expire old tokens.
- [x] Prevent token replay.
- [x] Validate tokens server-side.
- [x] Verify member approval and group membership.
- [x] Add the member Check in page.
- [x] Add QR scanning support.
- [x] Display recent attendance.
- [x] Add the admin attendance dashboard.
- [x] Display refreshed check-in totals.
- [x] Allow manual present/absent changes.
- [x] Manual attendance changes do not require a reason, per project decision.
- [ ] Preserve original attendance history.
- [x] Log every manual attendance change.
- [x] Support printed-code/manual fallback through the group-admin manual present/absent workflow.
- [x] Test cross-group, expired-token, revoked-token, duplicate, and removed-member scenarios.

## Phase 3 — Course and progression

- [x] Create exactly 22 ordered course sessions.
- [x] Store session titles and video metadata.
- [x] Add main-admin course settings/editor.
- [ ] Upload and replace videos through production cloud storage. Local filename assignment is implemented.
- [x] Protect video access.
- [x] Add the member course list.
- [x] Show completed, open, and locked states.
- [x] Unlock sessions sequentially on the server.
- [x] Explain why locked sessions are unavailable.
- [x] Add video playback for local demo videos.
- [x] Track progress per member and session.
- [x] The 90% completion rule is not applicable; completion uses an explicit finished flag.
- [x] Handle refresh and repeated viewing. Playback-position tracking is out of scope.
- [x] Allow rewatching completed sessions.
- [x] Allow downloads for finished sessions.
- [x] Test completion, member isolation, downloads, QR access, and unauthorized access.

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

- [ ] Expand the overview to all 15 groups.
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

- [x] Approve the Phase 1 scope.
- [x] Confirm the registration contact method.
- [x] Confirm whether schedule entries and attendance services are separate.
- [ ] Confirm the deletion policy for announcements and schedules.
- [x] Begin Phase 1 with navigation and baseline member/admin screens.

