# Member Portal (local, Task 1)

Needs Node.js 22 or newer. No install step and no packages.

    node server.js        # then open http://localhost:3000
    node --test           # run the tests

Dummy accounts (local use only), password `Local-pass-123`:
- main@example.local (main admin, sees group totals only)
- admin1@example.local, admin2@example.local, admin3@example.local (one per group)

To try it: open /request, request an account for Group 1, log in as admin1@example.local, approve it, then log in as the new member.
Delete `data.db` to start fresh.

Block 1 features: sign-up with clear errors, group admin approval, members list, remove member (with a confirm step), main admin adds group admins, audit log.

Block 2 (group news): group admins post announcements and schedule entries under the News tab; members see only their own group's news on Home and on /news.

Design: A.C.T.S. navy and gold theme on every page, About page, and members who were removed can sign up again.
