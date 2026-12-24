# A.C.T.S. Member Portal — Codex Project Context

> Purpose: This document gives Codex a durable reference for understanding the A.C.T.S. Member Portal requirements and UI designs. Read this before making changes to the project.
>
> Source documents supplied by the client:
> - `A.C.T.S. Member Portal Design Presentation and Features.pdf` (5 pages)
> - `A.C.T.S. Member Portal User Experience Mockups.pdf` (16 pages)
>
> This document summarizes those sources. If the existing codebase or a later client-approved requirement conflicts with this brief, identify the conflict and ask for clarification rather than silently choosing.

---

## 1. Project overview

Build a private, browser-based member portal for the **Alliance of Christian Teams in Saudi Arabia (A.C.T.S.)**.

The portal serves 15 A.C.T.S. groups. Each group has its own members, group administrator, attendance, announcements, and schedule. The portal also provides a shared 22-session online course.

The system must work on phones, tablets, and computers through a web browser. No mobile app installation is required. The interface is English-only. The only public-facing page is the login page; access to portal content requires authentication and approval.

The design direction is based on the A.C.T.S. identity:
- Deep navy backgrounds
- Gold accents and primary action buttons
- Serif headings
- Dark blue content cards with subtle borders
- Clear, readable supporting text
- Responsive layouts, especially for mobile

The A.C.T.S. philosophy shown in the member home screen is:

**“By His Grace, Our Jobs, For His Glory”**

## 2. Users, roles, and access boundaries

There are three roles.

### 2.1 Member
A member can:
- Request an account and select their group.
- Log in after their request has been approved.
- View their own group's announcements and schedule.
- Optionally check in to a service using a QR code.
- View their own recent attendance.
- Access the 22-session course in sequence.
- Rewatch completed sessions.
- Download course videos that they are allowed to open.
- Download their Certificate of Completion after finishing all 22 sessions.
- View A.C.T.S. information, vision, mission, philosophy, core values, and goals.

A member must not access another group's private content or another member's private account information.

### 2.2 Group administrator
A group administrator manages **only their assigned group**. They can:
- Review pending account requests for their group.
- Approve or reject requests.
- View approved members in their group.
- Remove a member who has left; removal immediately ends that member's access.
- Create and manage services for their group.
- Display the portal-generated QR code for a service.
- View service attendance and check-in totals.
- Manually mark a member present or absent when needed; a reason is required for manual changes.
- Create, edit, and delete announcements for their group.
- Create, edit, and delete schedule entries for their group.

A group administrator must never see or manage another group's members, requests, attendance, announcements, or schedule.

### 2.3 Main administrator
The main administrator oversees the entire portal and can:
- View a summary of all 15 groups.
- See group-level member counts, attendance summaries, and course progress.
- Add or remove group administrators.
- Manage the 22 course sessions and upload or replace session videos.
- Review a recent activity/audit record of important administrator actions.

The all-groups overview is a **summary only**. The design document specifically says it should not expose other groups' announcement text.

## 3. Account registration, approval, and login

### Registration request
The registration mockup (UX PDF, page 1) shows:
- Full name
- Phone or email (one contact method)
- Password, with a displayed minimum of 12 characters
- Group selection
- “Send request” action
- A note that a group administrator must review the request before the person can log in
- A link for people who are already approved to log in

The feature presentation (Design PDF, page 1) describes the contact field as one email address, while the mockup says “Phone or email.” This is a requirements discrepancy. Do not silently decide which is correct; preserve the current implementation if one exists and ask the project owner before changing the accepted contact method.

New accounts must remain pending until an authorized group administrator approves them. Pending and rejected accounts must not access protected portal pages.

### Approval
A group administrator sees only requests belonging to their own group and can approve or reject each request. Record who performed the decision and when.

### Login and session handling
- Only approved, active accounts can log in.
- Provide logout.
- Automatically expire inactive/authenticated sessions according to a secure policy.
- Include lockout after repeated incorrect password attempts.
- Store passwords using an appropriate modern password-hashing mechanism; never store plaintext passwords.
- Administrator accounts must have a second verification step before production launch, as required by the design presentation.

## 4. Member-facing screens and workflows

The member mockups use a bottom navigation bar with:
**Home · Check in · Course · Profile · About**

### 4.1 Home
UX PDF page 2:
- Greeting and member name
- Next service card, including day/time and venue
- Latest group announcement card
- Course progress card (example: “Session 4 of 22”) and continue button
- A.C.T.S. philosophy card

The home page must show information for the logged-in member's group, not another group.

### 4.2 Check in
UX PDF page 3:
- Explain that check-in is optional and is not required to take the course.
- Provide a camera/scanner area and a “Scan code” action.
- Show recent attendance records, including service date, status, and check-in time.

### 4.3 Service QR attendance rules
The portal generates QR codes; the organization does not need to design, print, or buy QR codes.

Expected flow:
1. A group administrator creates a service with a name, date, and time.
2. The portal generates a QR code for that service.
3. The administrator opens the attendance screen on a laptop, tablet, or projector at the venue.
4. Members open Check in on their phones and scan the displayed code.
5. The system records the attendance against the correct member and service.

Important rules:
- QR codes rotate/change every few minutes.
- A QR code must only work for members of the relevant group.
- A photo of an old QR code must not be reusable later or from home.
- Validate the QR token on the server; do not trust client-side data alone.
- Use short-lived, unpredictable tokens and prevent replay/reuse.
- If a venue has no screen, the design allows the administrator to print the code for that service or mark attendance manually.
- Manual attendance changes require a reason and must be logged.
- The design says check-in is optional. Course access must not depend on service attendance.

### 4.4 Course list and progression
UX PDF pages 4–5:
- There are exactly 22 ordered sessions.
- Show each session's state: completed, currently open/available, or locked.
- A member can rewatch completed sessions.
- Sessions unlock sequentially.
- A later session remains locked until the previous required session is complete.
- When a member tries to open a locked session, explain which earlier session must be completed and provide a button to go to it.

The mockup's example shows “3 of 22 sessions finished,” with sessions marked DONE, OPEN, and LOCKED. It skips a session number in the illustrative list; treat the mockup as a visual example, not as a reason to omit any of the 22 actual sessions.

### 4.5 Session video and completion
UX PDF page 6:
- Display the selected session title and video player.
- Show watched percentage/progress.
- A session is completed once at least **90%** of the video has been watched.
- Unlock the next session after completion.
- Provide video download for sessions the member is allowed to open.
- Downloads are described as always available for videos a member can open.

Implementation considerations:
- Track progress per member and per session on the server.
- Do not rely solely on a browser-reported percentage that can be trivially manipulated.
- Handle seeking, pauses, refreshes, and repeated viewing consistently.
- Define how progress is calculated for a video and protect completion updates from obvious client-side tampering.
- The source documents do not specify the video hosting provider, streaming technology, or anti-download controls. Do not invent a provider or promise DRM.

### 4.6 Course completion and certificate
UX PDF page 7:
After all 22 sessions are complete:
- Show a course-complete state.
- Generate a Certificate of Completion automatically.
- Certificate content shown in the mockup:
  - Member's name
  - Course title
  - Completion date
  - Unique reference number
- Allow the member to download the certificate as a PDF at any time.

The exact course title and certificate wording are still to be supplied/confirmed by A.C.T.S. (Design PDF page 4). Do not invent official wording.

### 4.7 About
UX PDF pages 8–9 show the A.C.T.S. content.

**Vision**
“Sending out armies of missionaries to reach the unreached in the Middle East, and in the Continent of Asia, especially in the Philippines and Beyond for the Lord Jesus Christ, as the waters cover the sea.”

**Mission**
“Uniting small churches, while equipping them for ministries. To plant more churches, and further building and strengthening up the body of Christ.”

**Philosophy**
“By His Grace, Our Jobs, For His Glory”

**Core values**
- **A — Align with God's Word:** We uphold the Bible as the final authority for our faith, teaching, character, and ministry.
- **C — Connect in Christlike Unity:** We pursue love, fellowship, humility, and cooperation, serving together as one body in Christ.
- **T — Train to Equip Faithful Disciples:** We strengthen churches, develop servant leaders, and equip every believer for spiritual growth.
- **S — Send to Proclaim and Multiply:** We empower every believer to proclaim the Gospel, make disciples, and multiply faithful witnesses.

**2027 goals**
1. Open Communication and Accountability
2. Leadership Journey
3. Discipleship Journey

### 4.8 Profile
The mockup's bottom navigation includes Profile, and the certificate screen is shown under the Profile tab. The source documents do not fully specify profile-editing fields or profile-management behavior. Do not invent profile-editing requirements without confirmation.

## 5. Group administrator screens

The group-admin mockups (UX PDF pages 10–13) use a desktop-style left sidebar:
**Requests · Attendance · Announcements · Schedule · Members**

### 5.1 Requests
- List pending requests for the administrator's group only.
- Show member name, contact detail, and request date.
- Provide Approve and Reject actions.
- Show the number of approved members in the group.

### 5.2 Attendance
- Show the selected service's name/date and a live or refreshed check-in count.
- Display the rotating QR code for the service.
- List members and their attendance state (e.g. PRESENT / NOT YET).
- Allow authorized manual attendance actions.
- Require a reason for manual changes and write an audit record.
- The design mockup shows “Mark absent” for a present member and “Mark present” for a not-yet member. Support the intended manual correction workflow without losing the original action history.

### 5.3 Announcements
- Form for a new announcement: title and message.
- “Post to my group” action.
- List previously posted announcements.
- Allow edit and delete.
- Only members of the same group can see the announcement.

### 5.4 Schedule
- Group administrator can create and manage schedule entries for their own group.
- The home screen uses the next service from the group's schedule.
- The detailed schedule mockup fields and validation rules are not fully specified in the PDFs; inspect existing implementation and seek clarification where necessary.

### 5.5 Members
- List approved/active members of the administrator's group.
- Show name, email/contact, join date, and status.
- Allow removal.
- Removing a member ends access immediately and prevents access to group content.
- Preserve necessary historical attendance/course/audit records unless the project owner has explicitly approved deletion. The source requires access removal but does not specify hard deletion of historical records.

## 6. Main administrator screens

The main-admin mockups (UX PDF pages 14–16) use a left sidebar:
**Overview · Groups and admins · Course settings · Certificates · Audit log**

### 6.1 All-groups overview
- Summary of all 15 groups.
- Show total members, average attendance, and course completion/progress information.
- Show group-level summary rows/cards.
- Do not show other groups' announcement text in this overview.

### 6.2 Groups and administrators
- View which group administrators are assigned to which groups.
- Add a group administrator.
- Remove a group administrator.
- Show whether the second verification step is enabled.
- Show recent activity, including examples such as:
  - Approved member
  - Marked attendance by hand
  - Changed a setting

### 6.3 Course settings
- Manage sessions 1 through 22.
- Upload a video where one does not exist.
- Replace an existing session video.
- Show whether a video has been uploaded.
- Downloads are always on for sessions a member can open, according to the mockup.
- The 90% watched threshold is the completion rule.

### 6.4 Certificates and audit log
The sidebar includes Certificates and Audit log. The PDFs do not fully define all actions, filters, or data shown on these pages. Do not assume undocumented functionality. Build only what is supported by existing code or confirmed requirements.

## 7. Privacy, security, and data handling requirements

The design presentation (page 4) states:
- Collect only the data needed: name, one email/contact method, group, attendance, course progress, and certificates.
- Do not collect national ID numbers.
- Do not track member locations.
- Every portal page requires login; search engines must not index private content.
- Passwords are stored in a scrambled/unreadable form.
- Administrator accounts require a second verification step before launch.
- Members can request deletion of their information.
- Lockout after repeated incorrect passwords.
- Administrator action records must not be editable or deletable.

Engineering expectations:
- Enforce authorization on the server for every protected action and data query.
- Scope group-admin queries and mutations by the administrator's assigned group on the server; never rely only on hiding UI elements.
- Prevent insecure direct-object-reference issues by checking ownership/group membership for every requested record.
- Use secure password hashing, CSRF protection where applicable, input validation, output escaping, secure cookies, HTTPS in production, and rate limiting.
- Keep secrets and credentials out of source control.
- Protect uploaded video and certificate files from unauthorized access.
- Keep audit events append-only from the application's normal admin interface.
- Do not expose private portal pages to crawlers; use authentication and appropriate no-index headers/meta where relevant.
- Design a safe, documented process for member data deletion requests. The source says members can ask for deletion but does not specify the exact workflow or retention exceptions.

## 8. Data concepts likely needed

The PDFs describe behavior, not a database schema. The following are conceptual entities inferred from those requirements, not a prescribed schema. Inspect the current repository and database before creating or changing tables.

Potential entities:
- Groups
- Users / Members
- Roles or role assignments
- Account requests / approval status
- Services
- Attendance records
- QR attendance tokens
- Announcements
- Schedule entries
- Course sessions (22)
- Member course progress
- Certificates
- Administrator audit events
- Authentication / second-factor configuration

Important relationships and constraints:
- Each member belongs to one group in the presented registration flow.
- Each group has its own group administrator(s).
- A group administrator is scoped to their assigned group(s), as explicitly configured.
- Attendance belongs to a member and a service; service and member must belong to the same group.
- Announcements and schedule entries belong to a group.
- Course progress belongs to a member and a course session.
- Session order determines unlock eligibility.
- Certificate issuance requires completion of all 22 sessions.
- Audit events identify the actor, action, affected record where appropriate, and timestamp.

Do not assume the final schema or framework from this list.

## 9. Visual design references

Use the UX PDF as the visual reference:
- Member mobile screens: pages 1–9.
- Group administrator desktop screens: pages 10–13.
- Main administrator desktop screens: pages 14–16.

Maintain the visual identity:
- Deep navy page background.
- Slightly lighter navy/blue cards and form fields.
- Gold for primary buttons, selected navigation, labels, and emphasis.
- Light text with muted blue-gray supporting text.
- Serif display headings; clean sans-serif body text.
- Rounded cards and inputs with restrained gold/gray borders.
- Generous spacing and clear hierarchy.
- Responsive member experience with bottom navigation on mobile.
- Admin experience with a left sidebar on desktop; adapt appropriately to smaller screens.

Treat mockup names, dates, numbers, and progress values in square brackets or examples as placeholders, not real data.

## 10. Delivery order and milestones in the presentation

The proposed implementation sequence is:
1. Joining and login
2. Attendance
3. Course and certificate
4. Schedules and announcements

The 14-week presentation proposes these milestones:
- **Demo 1 — end of week 2:** members can request accounts, get approved, log in, be removed, and read their group's schedule and announcements.
- **Demo 2 — end of week 6:** full member journey works, including check-in and course progression with locked sessions and 90% tracking.
- **Pilot ready — end of week 12:** all features are built and secured, with the A.C.T.S. visual identity applied.
- **Go/no-go — end of week 14:** one group has used the system for two weeks; stakeholders decide whether to open it to all 15 groups.

Client tasks shown in the Gantt chart include providing logo/group details, course videos, and selecting hosting/email. These dependencies should be tracked rather than fabricated by the development team.

## 11. Open questions and source ambiguities

Confirm these with the project owner/client before making irreversible design decisions:

1. **Registration contact field:** Design presentation says one email address; registration mockup says “Phone or email.” Which is authoritative?
2. **Group setup:** What are the official names/details of all 15 groups?
3. **Administrators:** Who is the main administrator, and who leads each group?
4. **Course title and certificate wording:** A.C.T.S. must provide the official title and wording.
5. **Course content:** What are the 22 session titles, video files, and final ordering?
6. **Video hosting:** Where will videos be stored/streamed, and what are the file-size/format limits?
7. **Second verification:** Which two-step verification method should administrator accounts use?
8. **Manual attendance:** Which reasons/options should be available, and can admins mark a member absent after a check-in?
9. **Deletion requests:** Who approves them, what is deleted, and what historical/audit records must be retained?
10. **Schedule details:** What fields, recurrence rules, time zone, and notification behavior are required?
11. **Certificates page:** What does the main administrator need to see or manage on this page?
12. **Audit log:** Which events, filters, export options, and retention period are required?
13. **Profile page:** Can members edit their details, or is it read-only?
14. **Operational setup:** Hosting provider, domain, email service, backups, and production deployment process.

Do not block unrelated implementation work on every open question. Use safe, reversible defaults only where appropriate, document them, and ask before decisions that affect data, security, or client expectations.

## 12. Instructions to Codex when working in this repository

Before coding:
1. Inspect the repository structure, existing documentation, package/dependency files, routes, database schema/migrations, authentication, and current UI.
2. Identify the actual framework, language, database, and deployment setup from the code. Do not assume a stack.
3. Summarize what is already implemented and compare it with this project brief.
4. Identify the smallest logical next task. Do not rewrite working features without a reason.

While coding:
- Treat this document and the supplied PDFs as the product requirements and visual reference.
- Preserve existing architecture and coding conventions unless a change is justified.
- Implement features in small, testable steps.
- Enforce permissions on the server, especially group separation.
- Validate input on the server and handle errors clearly.
- Use realistic placeholder data only for UI development; never present mock data as production data.
- Do not hardcode the 15 groups, real members, course videos, official course title, or administrator identities unless supplied through approved seed/configuration data.
- Do not invent features not described here. Flag useful ideas as proposals.
- Add or update tests for access control, account approval, group isolation, attendance, course unlocks, and certificate eligibility where the test setup allows.
- Avoid destructive database changes. Explain migration impact before applying changes that could delete or alter user data.
- Never expose secrets, passwords, tokens, or private member information in logs or client-side code.

After each task:
1. Summarize files changed and behavior implemented.
2. State tests/checks run and their results.
3. List any assumptions or unresolved questions.
4. Suggest the next smallest implementation step.

## 13. First task for Codex

Do not immediately start building or replacing the application.

First:
1. Read this `CODEX_PROJECT_CONTEXT.md`.
2. Inspect the entire existing repository.
3. Report the detected technology stack and current project structure.
4. Create a feature/status checklist against sections 2–10 of this document, marking each item as implemented, partially implemented, missing, or unclear.
5. Identify security or data-model risks, especially group isolation, approval gating, QR replay prevention, course progression, and admin permissions.
6. Recommend a phased implementation plan based on the actual state of the codebase.
7. Wait for approval before performing large refactors or destructive database changes.
