# A.C.T.S. Member Portal — Frontend Design & UX Guidelines

## 1. Purpose

This document establishes the frontend design standards and user experience guidelines for the A.C.T.S. Member Portal.

The goal is to create a modern, professional, intuitive, and mobile-responsive web application that provides a consistent experience for:

- Members
- Group Administrators
- Main Administrators

The frontend must prioritize usability, accessibility, responsiveness, visual consistency, and performance.

**Important:** This document defines frontend design and implementation standards only. Follow the existing project roadmap for development phases, priorities, milestones, and implementation order. Do not create a separate development roadmap or introduce additional phases.

---

## 2. Design Philosophy

The A.C.T.S. Member Portal should feel like a polished, modern membership management platform rather than a basic administrative website.

The overall experience should be:

- **Modern:** Clean layouts, refined typography, consistent spacing, and contemporary UI components.
- **Professional:** A trustworthy appearance suitable for an organization managing multiple church groups.
- **Simple:** Users should understand where they are, what they can do, and how to complete their tasks.
- **Accessible:** Easy to use for people with different levels of technical experience.
- **Responsive:** Fully functional across smartphones, tablets, laptops, and desktop computers.
- **Consistent:** All roles should share a common visual identity and design language.
- **Efficient:** Minimize unnecessary steps, excessive information, and confusing interactions.

Avoid unnecessarily complicated layouts, excessive animations, overcrowded dashboards, and decorative elements that interfere with usability.

---

## 3. Visual Identity and Design System

Use the existing design presentation and mockups as the primary visual reference.

### 3.1 Color Palette

The visual identity should revolve around deep navy, gold, white, and neutral colors.

Suggested starting palette:

| Purpose | Color | Hex |
|---|---|---|
| Primary | Deep Navy | `#14243A` |
| Primary Dark | Dark Navy | `#0D192A` |
| Primary Light | Soft Blue | `#EAF0F6` |
| Accent | Champagne Gold | `#C7A45A` |
| Accent Light | Soft Gold | `#F5EEDC` |
| Background | Light Gray | `#F6F7F9` |
| Surface | White | `#FFFFFF` |
| Secondary Surface | Off White | `#F0F2F5` |
| Primary Text | Dark Slate | `#17212F` |
| Secondary Text | Muted Gray | `#667085` |
| Border | Light Gray | `#E3E7ED` |
| Success | Green | `#217A50` |
| Warning | Amber | `#A96812` |
| Danger | Red | `#B42318` |
| Information | Blue | `#245EA8` |

These values are starting recommendations, not mandatory replacements for an existing established theme.

Use gold sparingly for important accents, selected indicators, progress highlights, and primary visual details. Avoid using it excessively across large backgrounds or body text.

### 3.2 Typography

Use a combination of:

- **Serif typography:** For selected page headings, prominent titles, and brand-related visual elements.
- **Sans-serif typography:** For body text, navigation, buttons, forms, tables, and general interface content.

Typography requirements:

- Maintain a consistent type scale.
- Use readable font sizes, especially on mobile devices.
- Prefer approximately 16px for standard body text.
- Use appropriate font weights to establish hierarchy.
- Avoid excessive capitalization.
- Keep headings concise and meaningful.
- Avoid overly small or low-contrast supporting text.

### 3.3 Spacing and Layout

Use a consistent spacing system throughout the application.

Recommended spacing values:

- 4px
- 8px
- 12px
- 16px
- 20px
- 24px
- 32px
- 40px
- 48px

Use whitespace to separate content naturally.

Cards, forms, navigation elements, dialogs, and other components should have consistent spacing and corner radii.

Avoid excessive borders, shadows, and unnecessary containers.

### 3.4 Component Styling

Use a consistent approach for:

- Buttons
- Cards
- Input fields
- Dropdowns
- Navigation items
- Tables
- Status badges
- Dialogs
- Notifications
- Progress indicators
- Page headers

Prefer subtle borders, restrained shadows, and clear visual hierarchy.

Avoid mixing unrelated component styles across different pages.

---

## 4. Mobile-First Responsive Design

Mobile responsiveness is one of the highest priorities of this project.

Do not simply shrink the desktop interface to fit smaller screens. Design layouts that adapt naturally to the available screen size.

### 4.1 Required Viewport Testing

Check the application at approximately these screen widths:

| Device Category | Width |
|---|---:|
| Small Mobile | 320px |
| Standard Mobile | 375px |
| Large Mobile | 430px |
| Tablet | 768px |
| Small Laptop | 1024px |
| Desktop | 1440px |

These are testing targets, not mandatory CSS breakpoint values.

### 4.2 Mobile Requirements

The application must:

- Avoid unintended horizontal scrolling.
- Prevent text and buttons from overflowing their containers.
- Use layouts appropriate for narrow screens.
- Maintain readable typography.
- Provide sufficiently large touch targets.
- Make forms comfortable to complete on mobile.
- Keep important actions visible and accessible.
- Prevent fixed navigation from covering page content.
- Ensure dialogs fit within the available viewport.
- Support vertical scrolling for long content.
- Avoid hover-dependent interactions.

Aim for touch targets around 44 × 44 CSS pixels wherever practical.

### 4.3 Responsive Navigation

**Member Portal**

Use a mobile-friendly navigation pattern. A bottom navigation bar is recommended for the primary member destinations if it fits the existing design.

Consider the following destinations:

- Home
- Check in
- Course
- Profile
- About

Requirements:

- Clearly identify the active navigation item.
- Use recognizable icons with readable labels.
- Account for mobile safe areas.
- Ensure the navigation does not cover important content.
- Keep navigation consistent across member pages.

**Administrator Portals**

For Group Administrators and Main Administrators:

- Use a collapsible sidebar or mobile navigation drawer.
- Use a persistent sidebar on larger screens where appropriate.
- Clearly identify the active page.
- Keep administrative navigation organized.
- Ensure the mobile drawer can be opened and closed easily.
- Close the drawer after navigation where appropriate.

The navigation should be consistent in appearance while displaying only the destinations permitted for each role.

---

## 5. User Experience Guidelines by Role

All pages must follow the role permissions and functional requirements defined in `CODEX_PROJECT_CONTEXT.md`.

### 5.1 Member Portal

**Home**

Prioritize information that members need immediately.

Recommended content:

- Welcome message
- Member and group information
- Course completion progress
- Current available session
- Attendance information, where applicable
- Relevant announcements

Avoid overcrowding the dashboard with unnecessary statistics.

**Check In**

The QR check-in experience should be straightforward.

Requirements:

- Display a clearly visible QR code.
- Explain how members should use it.
- Show loading states while generating the code.
- Display expiration information when supplied by the backend.
- Provide a refresh option when the code expires.
- Explain invalid or expired states clearly.
- Do not display fabricated QR validity or countdown information.

QR check-in must remain optional according to the project requirements.

**Course**

The course interface must make the 22-session learning sequence easy to understand.

Requirements:

- Display all 22 sessions.
- Show completed, available, and locked sessions distinctly.
- Clearly indicate the member's current progress.
- Explain why a session is locked when appropriate.
- Make the currently available session easy to identify.
- Display video completion progress.
- Reflect the required 90% video completion threshold.
- Allow completed sessions to be replayed according to the requirements.
- Display downloadable resources only when the member is authorized to access them.

Do not change course progression rules through frontend implementation.

**Profile**

Requirements:

- Organize information into understandable sections.
- Clearly distinguish editable and read-only information.
- Provide visible labels for all fields.
- Display validation errors near the relevant fields.
- Provide clear save confirmation.
- Warn users before discarding unsaved changes when appropriate.

**About**

Present approved organization and course information using readable sections, headings, and supporting content.

Do not invent organizational details, policies, or contact information.

### 5.2 Group Administrator Portal

The Group Administrator interface should prioritize operational efficiency.

**Requests**

- Display pending registration requests clearly.
- Make member information easy to review.
- Provide distinct approval and rejection actions.
- Require confirmation for consequential actions.
- Show the result of completed actions.
- Prevent duplicate submissions.

**Attendance**

- Provide clear date and attendance filtering.
- Make attendance records easy to read.
- Use text labels alongside colors for attendance statuses.
- Provide understandable empty states.
- Make supported correction actions explicit.

**Announcements**

- Provide a clear announcement creation interface.
- Distinguish draft, published, and other supported states.
- Make editing and deletion actions easy to understand.
- Require confirmation before destructive actions.

**Schedule**

- Display upcoming events in a clear, mobile-friendly format.
- Prioritize date, time, title, and relevant information.
- Use a calendar interface only when it improves the existing workflow.

**Members**

- Provide search and filtering where supported.
- Use responsive tables on desktop.
- Use mobile-friendly lists or cards on smaller screens.
- Make member details easy to review.
- Keep administrative actions clearly separated from member information.

### 5.3 Main Administrator Portal

The Main Administrator interface should support organization-wide management.

**Overview**

- Display useful organizational summaries.
- Make cross-group information easy to understand.
- Prioritize meaningful metrics.
- Use charts only when they provide useful information.
- Ensure all metrics come from actual application data.

**Groups and Admins**

- Clearly display group and administrator relationships.
- Make administrative assignments understandable.
- Require confirmation for access-related changes.
- Clearly communicate administrative permissions.

**Course Settings**

- Organize course configuration into understandable sections.
- Clearly identify important settings.
- Warn administrators before changes that may affect member progress or course access.
- Preserve existing course rules unless explicitly authorized to change them.

**Certificates**

- Make certificate information easy to find.
- Provide clear preview and download interactions where supported.
- Display the correct member name, course title, completion date, and unique reference number using trusted application data.

**Audit Log**

- Display audit records in a readable format.
- Provide filtering and searching where supported.
- Clearly communicate what each recorded action represents.
- Preserve the append-only nature of the audit log.

---

## 6. Reusable Frontend Components

Build a consistent component system using the conventions and technologies already present in the repository.

Avoid creating separate implementations of the same UI pattern for every page.

Recommended shared components include:

### Layout Components

- Application layout
- Member navigation
- Administrator sidebar
- Mobile navigation drawer
- Page header
- Content container
- Breadcrumb navigation, where appropriate

### UI Components

- Primary button
- Secondary button
- Outline button
- Danger button
- Text button
- Card
- Status badge
- Avatar
- Dropdown
- Tooltip
- Divider
- Progress bar
- Modal or dialog
- Toast notification

### Form Components

- Text input
- Password input
- Email input
- Select field
- Textarea
- Checkbox
- Radio button
- Form label
- Validation message
- Search field

### Data Components

- Responsive table
- Mobile data card
- Pagination, where needed
- Search and filter toolbar
- Empty state
- Loading skeleton
- Error state
- Confirmation dialog

### Specialized Components

- Course session card
- Course progress indicator
- QR code panel
- Attendance status indicator
- Certificate preview

Shared components should be reusable without becoming unnecessarily complicated or difficult to maintain.

---

## 7. Interaction and Feedback Standards

Every interactive element must communicate its current state.

### Buttons

Provide appropriate states:

- Default
- Hover
- Focus
- Active
- Disabled
- Loading

Prevent duplicate form submissions while an action is processing.

### Forms

All forms should:

- Have visible labels.
- Use understandable validation messages.
- Clearly identify required fields.
- Preserve entered values after recoverable validation errors.
- Display loading feedback during submission.
- Confirm successful submissions.
- Prevent accidental duplicate requests.

Place error messages near the affected field.

Do not rely on placeholders as substitutes for labels.

### Loading States

Use loading indicators or skeletons when content takes time to load.

Avoid displaying blank pages while waiting for application data.

### Empty States

Empty states should explain:

- What information is currently unavailable.
- Why the section may be empty, when known.
- What action the user can take next, if applicable.

### Error States

Use understandable messages rather than raw technical errors.

Provide retry actions when appropriate.

Never expose database errors, stack traces, internal server information, or sensitive technical details to users.

### Success Feedback

Clearly communicate completed actions such as:

- Registration submitted
- Member approved
- Attendance recorded
- Profile updated
- Announcement published
- Course session completed
- Certificate generated

Use appropriate inline feedback or notifications.

---

## 8. Accessibility Standards

Follow accessible design practices, aiming for WCAG 2.2 AA where practical.

Requirements:

- Use semantic HTML elements.
- Maintain a logical heading hierarchy.
- Provide visible keyboard focus indicators.
- Ensure interactive elements work using a keyboard.
- Use accessible names for icon-only buttons.
- Associate form labels with their corresponding inputs.
- Provide understandable validation messages.
- Maintain sufficient text and interface contrast.
- Do not communicate important information using color alone.
- Provide meaningful alternative text for informative images.
- Respect reduced-motion preferences.
- Ensure dialogs manage keyboard focus appropriately.
- Use appropriate navigation and content landmarks.

Do not assume that using a component library automatically makes the application accessible. Verify the actual implementation.

---

## 9. Animation and Visual Effects

Use animation only when it improves the user experience.

Appropriate examples:

- Subtle button transitions.
- Smooth navigation drawer transitions.
- Dialog opening and closing.
- Progress indicator updates.
- Small loading animations.

Avoid:

- Excessive page entrance animations.
- Large animated backgrounds.
- Unnecessary parallax effects.
- Constantly moving decorative elements.
- Animations that delay access to content.
- Distracting transitions.

Respect the user's reduced-motion preference.

The interface should remain polished even when animations are disabled.

---

## 10. Performance Standards

The frontend must remain lightweight and responsive, particularly on mobile devices and slower internet connections.

Requirements:

- Reuse existing project dependencies where possible.
- Avoid unnecessary packages.
- Optimize images and other static assets.
- Lazy-load non-critical resources when appropriate.
- Avoid unnecessary component re-rendering.
- Keep styles organized and maintainable.
- Avoid oversized frontend bundles.
- Handle asynchronous requests properly.
- Prevent unnecessary repeated API calls.
- Use loading and error states for network-dependent content.

Do not sacrifice maintainability for unnecessary visual effects.

---

## 11. Security and Permission Awareness

The frontend must respect the application's role-based access control.

Requirements:

- Members must only access their permitted information.
- Group Administrators must only manage their assigned group.
- Main Administrators must have access according to their authorized permissions.
- Unauthorized actions must not be presented as available actions.
- Sensitive information must not be unnecessarily displayed.
- User-controlled values must not determine authorization.
- Role, group assignment, attendance, course completion, and certificate eligibility must be validated by the backend.

**Important:** Hiding a button in the frontend is not a security measure by itself. The backend must enforce all permissions.

Never expose secrets, private keys, or server-side credentials in frontend code.

Do not store plaintext passwords or sensitive authentication information in browser storage.

---

## 12. Content and Microcopy

Use simple, respectful, and consistent language throughout the platform.

Examples:

- Submit registration
- View course
- Continue learning
- Check attendance
- Approve member
- Reject request
- Publish announcement
- Update profile
- Download certificate

Guidelines:

- Prefer short and understandable labels.
- Avoid unnecessary technical terminology.
- Keep button labels action-oriented.
- Use consistent terminology for members, groups, sessions, and administrators.
- Use consistent date and time formats.
- Explain unfamiliar actions briefly.
- Avoid vague error messages such as "Something went wrong" when more useful information can safely be provided.

Use approved organization content. Do not invent policies, mission statements, contact information, or organizational details.

---

## 13. Frontend Code Quality

Follow the existing project's architecture and coding conventions.

Before implementing frontend changes:

- Inspect the existing framework and project structure.
- Identify existing reusable components.
- Understand the routing system.
- Understand how authentication and authorization are handled.
- Review the existing styling approach.
- Identify existing API integrations.
- Preserve working functionality.

Implementation requirements:

- Reuse existing components where appropriate.
- Keep components organized and maintainable.
- Avoid unnecessarily large components.
- Avoid duplicated styling and conflicting CSS.
- Use consistent naming conventions.
- Keep frontend and backend responsibilities separate.
- Do not replace real API integrations with mock data.
- Do not introduce unnecessary dependencies.
- Do not perform large refactors without a clear reason.
- Do not change business logic while working on visual improvements unless explicitly authorized.

When requirements are unclear, ask for clarification rather than inventing functionality.

---

## 14. Testing and Quality Assurance

Every frontend change should be checked for functionality, responsiveness, and visual consistency.

### Responsive Testing

Check:

- Small mobile screens
- Standard mobile screens
- Tablets
- Laptops
- Desktop monitors

Verify that:

- No unintended horizontal scrolling occurs.
- Navigation remains usable.
- Forms fit the viewport.
- Tables remain readable.
- Dialogs fit smaller screens.
- Buttons remain accessible.
- Content is not hidden behind fixed navigation.

### Functional Testing

Verify that:

- Navigation links work.
- Buttons perform their intended actions.
- Forms submit correctly.
- Validation works.
- Loading indicators appear when needed.
- Error messages are understandable.
- Success feedback appears appropriately.
- Role-based pages respect permissions.
- Existing application functionality remains intact.

### Accessibility Testing

Check:

- Keyboard navigation.
- Visible focus indicators.
- Form labels.
- Color contrast.
- Heading structure.
- Accessible names for controls.
- Status indicators that do not rely on color alone.

Run the existing build, lint, and test commands where available.

Document any unresolved issues rather than silently ignoring them.

---

## 15. Final Design Standard

The finished A.C.T.S. Member Portal should provide:

1. A consistent visual identity across all user roles.
2. A polished and professional interface.
3. A genuinely mobile-first responsive experience.
4. Clear and intuitive navigation.
5. Reusable and maintainable UI components.
6. Accessible forms and interactive elements.
7. Clear loading, empty, error, and success states.
8. Consistent typography, spacing, and component styling.
9. Efficient interactions that minimize user confusion.
10. Reliable integration with existing backend functionality.
11. Strict adherence to role-based permissions.
12. A consistent experience across the entire application.

**Most importantly:** Prioritize usability and functionality over decorative design. A beautiful interface is not successful if users cannot easily understand or complete their tasks.

---

## 16. Instructions to Codex

When working on the A.C.T.S. Member Portal:

1. Read `CODEX_PROJECT_CONTEXT.md` to understand the application's requirements and functionality.
2. Read this document to understand the frontend design and UX standards.
3. Follow the existing project roadmap for development sequence and priorities.
4. Do not create a competing roadmap or introduce additional development phases.
5. Inspect the existing repository before making implementation decisions.
6. Preserve existing functionality and backend integrations.
7. Apply the design standards consistently across all user roles.
8. Prioritize mobile responsiveness throughout implementation.
9. Verify changes at multiple viewport sizes.
10. Report significant design decisions, implementation changes, and unresolved issues.

The objective is to enhance the entire application's frontend while preserving the established project requirements and development roadmap.
