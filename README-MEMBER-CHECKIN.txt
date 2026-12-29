A.C.T.S. ATTENDANCE + MEMBER CHECK-IN UPDATE

This package combines the attendance workflow update with the member-side QR scanning experience.

Files included:
- server.js
- routes/attendance.js
- server.test.js
- views.js
- public/app.js
- public/style.css

Member flow:
1. Member signs in and opens Check in.
2. Member taps Open camera and allows camera access.
3. The page scans the QR code displayed by their own Group Admin.
4. The scanner only accepts an A.C.T.S. /check-in URL from the same website with a numeric service ID and 64-character token.
5. The member reviews the service details and taps Confirm check in.
6. Server validates the live QR token and group membership again, prevents duplicate attendance, and records the check-in.
7. Member returns to Check in and sees the success message and recent attendance history.

Fallbacks:
- If BarcodeDetector is unsupported, use the phone's native camera app to scan the QR code and open its link.
- The Scan from image option is available on browsers supporting BarcodeDetector.
- Camera access requires HTTPS and browser permission. No camera image is uploaded.

Security:
- QR validation remains server-side.
- The scanner only navigates to same-origin A.C.T.S. check-in links.
- Confirmation POST revalidates token expiry/revocation and the member's group.
- Existing unique attendance constraint prevents duplicate check-ins.

Install dependencies in your project and run:
  npm ci
  npm test

Do not overwrite your entire project with this ZIP. Copy the included files into the matching paths on your existing branch, review your Git diff, and keep your existing .env and other local files. This package does not push to GitHub.

Test note: In the preparation environment, npm test could not start because node_modules are not installed (missing qrcode). Run npm ci and npm test locally before deployment. JavaScript syntax checks passed for server.js, routes/attendance.js, and public/app.js.
