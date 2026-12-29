A.C.T.S. Member Portal — Usability, Icons & Contextual Help Update

Replace these four files in your existing project, keeping the folder paths:
- views.js
- public/app.js
- public/style.css
- public/theme.js

What this update does:
- Adds clear contextual descriptions to member and administrator navigation.
- Restores desktop hover and keyboard-focus help.
- Adds a small, separate ? help affordance on touch devices, so users can open instructions without accidentally activating the underlying navigation/action.
- Positions one shared tooltip bubble using the available viewport space, clamping it at the left/right edges and choosing above/below placement to prevent clipping.
- Adds consistent inline SVG icons to common actions while retaining action text for clarity.
- Keeps navigation labels visible and keeps accessible names on icon controls.
- Uses new asset version query strings to prevent stale cached CSS/JS from masking the update.

Safety:
- This package contains only the four files listed above.
- Do not replace other project files with this package.
- Keep working on phase-5-member-experience; do not merge into main automatically.

Validation performed:
- node --check public/app.js
- node --check public/theme.js
- node --check views.js
- npm test (36 passed, 0 failed)
