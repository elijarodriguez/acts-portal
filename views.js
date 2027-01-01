'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const page = (title, body) => {
  const match = /name="_csrf" value="([^"]*)"/.exec(body);
  const securedBody = match ? body.replace(/<form method="post"([^>]*)>/g, `<form method="post"$1><input type="hidden" name="_csrf" value="${match[1]}">`) : body;
  // Only signed-in pages (they carry the identity bar) may name the organization.
  const neutral = !securedBody.includes('<div class="bar">');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${neutral ? 'Member Portal' : esc(title)}</title><script src="/theme.js?v=3"></script><link rel="stylesheet" href="/style.css?v=32"></head><body>${neutral ? '' : '<header class="brand"><img class="logo" src="/acts_logo.png" alt="A.C.T.S. logo"><div><div class="bn">A.C.T.S.</div><div class="bs">ALLIANCE OF CHRISTIAN TEAMS IN SAUDI ARABIA</div></div></header>'}<main>${securedBody}</main><script src="/app.js?v=11" defer></script></body></html>`;
};

const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const uiIconPaths = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  megaphone: '<path d="m3 11 18-5v12L3 13v-2ZM5 14l2 6h4l-2-6M21 10v4"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22zM4 4.5v15A2.5 2.5 0 0 1 6.5 17H20"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'
};
const uiIcon = (name, className = 'ui-icon') => {
  const path = uiIconPaths[name];
  if (!path) return '';
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
};
const icons = { '/home': 'M3 11l9-7 9 7M5 10v10h14V10', '/check-in': 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z', '/course': 'M8 5v14l11-7z', '/profile': 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', '/about': 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01',
  '/admin': 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', '/admin/invites': 'M3 6h18v12H3zM3 7l9 7 9-7', '/admin/attendance': 'M4 12l5 5L20 6', '/admin/news': 'M4 10v4h4l8 5V5L8 10zM19 9v6', '/admin/schedule': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', '/admin/members': 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 010 6M18 15c2 1 3 3 3 5', '/admin/course': 'M8 5v14l11-7z', '/admin/audit': 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', '/admin/certificates': 'M12 14a5 5 0 100-10 5 5 0 000 10zM9 13l-2 8 5-3 5 3-2-8' };

const navHelp = {
  '/home': 'Your home dashboard, course progress, and latest group updates.',
  '/check-in': 'Record your attendance for a church service.',
  '/course': 'Open your learning sessions and track your progress.',
  '/profile': 'View and update your member information.',
  '/about': 'Learn about A.C.T.S. and get help using the portal.',
  '/admin': 'Review requests and see your group administration overview.',
  '/admin/invites': 'Create and manage member invitation links.',
  '/admin/attendance': 'Create services and manage member attendance.',
  '/admin/news': 'Publish and manage announcements for your group.',
  '/admin/schedule': 'Create and manage upcoming church services.',
  '/admin/members': 'View approved members in your group.',
  '/admin/course': 'Manage course sessions and learning content.',
  '/admin/audit': 'Review important administrative activity.',
  '/admin/certificates': 'View and manage member certificates.'
};

const bar = (user, current) => `<div class="bar"><div class="identity"><strong>${esc(user.name)}</strong><span class="role-label">${user.role === 'member' ? 'MEMBER' : user.role === 'group_admin' ? 'GROUP ADMIN' : 'MAIN ADMIN'}</span></div><form method="post" action="/logout"><input type="hidden" name="_csrf" value="${esc(user.csrf_token || '')}"><button class="ghost" data-tooltip="Sign out of your account.">Log out</button></form></div>${user.role === 'member' ? `<nav class="nav" aria-label="Member navigation">${[['/home', 'Home'], ['/check-in', 'Check in'], ['/course', 'Course'], ['/profile', 'Profile'], ['/about', 'About']].map(([href, label]) => `<a href="${href}"${href === current ? ' class="on"' : ''} data-tooltip="${navHelp[href]}">${icon(icons[href])}<span>${label}</span></a>`).join('')}</nav>` : ''}`;

// One fixed menu per role, so it is the same on every page.
const mainMenu = [['/admin', 'Overview'], ['/admin/invites', 'Invitations'], ['/admin/course', 'Course content'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']];
const groupMenu = [['/admin', 'Requests'], ['/admin/invites', 'Invitations'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']];

const tabs = (current, items) => { const navItems = items.some(([href]) => href === '/admin/audit') ? mainMenu : groupMenu; return `<nav class="tabs" id="admin-navigation" aria-label="Administration navigation">${navItems.map(([href, label]) => href === current ? `<strong tabindex="0" aria-current="page" data-tooltip="${navHelp[href] || `Open ${label.toLowerCase()}.`}">${icon(icons[href] || '')}<span>${label}</span></strong>` : `<a href="${href}" data-tooltip="${navHelp[href] || `Open ${label.toLowerCase()}.`}">${icon(icons[href] || '')}<span>${label}</span></a>`).join('')}</nav>`; };

const post1 = (action, fields, label, className = '', csrf = '') => `<form method="post" action="${action}">${Object.entries({ ...fields, _csrf: csrf }).map(([key, value]) => `<input type="hidden" name="${key}" value="${esc(value)}">`).join('')}<button class="${className}">${label}</button></form>`;

module.exports = { esc, page, bar, tabs, post1, uiIcon };
