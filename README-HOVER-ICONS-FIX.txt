A.C.T.S. Member Portal - Hover Help and Schedule Icon Fix

Files included:
- views.js
- server.js
- public/app.js
- public/style.css

Changes:
1. Removed the injected '?' help controls entirely.
2. Contextual help now appears only when a mouse pointer hovers over a control with data-tooltip. It does not open on touch, click, or keyboard focus.
3. Tooltip bubbles are centered/clamped to the viewport and choose above/below placement based on available space. Long descriptions wrap and are height-limited.
4. Schedule date, time, and location are rendered as distinct icon-and-value rows on the News page, home service card, and admin schedule views. Accessible text labels remain available to screen readers.
5. Announcement posted date now also has a calendar icon.
6. Stylesheet and app script query versions were bumped to avoid stale browser caches.

Replace these files in your existing phase-5-member-experience working tree. Review the diff before committing. No database or business-logic changes are included.

Validation performed:
- node --check public/app.js
- node --check server.js
- node --check views.js
- node --check routes/news.js
- npm test (36 passing)
