'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const page = (title, body) => {
  const match = /name="_csrf" value="([^"]*)"/.exec(body);
  const securedBody = match ? body.replace(/<form method="post"([^>]*)>/g, `<form method="post"$1><input type="hidden" name="_csrf" value="${match[1]}">`) : body;
  // Only signed-in pages (they carry the identity bar) may name the organization.
  const neutral = !securedBody.includes('<div class="bar">');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${neutral ? 'Member Portal' : esc(title)}</title><script src="/theme.js?v=3"></script><link rel="stylesheet" href="/style.css?v=19"></head><body>${neutral ? '' : '<header class="brand"><img class="logo" src="/acts_logo.png" alt="A.C.T.S. logo"><div><div class="bn">A.C.T.S.</div><div class="bs">ALLIANCE OF CHRISTIAN TEAMS IN SAUDI ARABIA</div></div></header>'}<main>${securedBody}</main><script src="/app.js?v=9" defer></script></body></html>`;
};

const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const icons = { '/home': 'M3 11l9-7 9 7M5 10v10h14V10', '/check-in': 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z', '/course': 'M8 5v14l11-7z', '/profile': 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', '/about': 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01',
  '/admin': 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', '/admin/invites': 'M3 6h18v12H3zM3 7l9 7 9-7', '/admin/attendance': 'M4 12l5 5L20 6', '/admin/news': 'M4 10v4h4l8 5V5L8 10zM19 9v6', '/admin/schedule': 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', '/admin/members': 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 010 6M18 15c2 1 3 3 3 5', '/admin/course': 'M8 5v14l11-7z', '/admin/audit': 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', '/admin/certificates': 'M12 14a5 5 0 100-10 5 5 0 000 10zM9 13l-2 8 5-3 5 3-2-8' };

const navDescriptions = { '/home': 'View your member dashboard and latest updates', '/check-in': 'Check in to a church service and review attendance', '/course': 'Continue your 22-session learning course', '/profile': 'View your account details and course progress', '/about': 'Learn about the A.C.T.S. Member Portal', '/admin': 'Review requests and group activity', '/admin/invites': 'Create and manage member invitations', '/admin/attendance': 'Review service attendance records', '/admin/news': 'Publish and manage church announcements', '/admin/schedule': 'Manage upcoming church activities', '/admin/members': 'View and manage group members', '/admin/course': 'Manage the 22 course sessions', '/admin/audit': 'Review administrative activity records', '/admin/certificates': 'Review member course certificates' };

const bar = (user, current) => `<div class="bar"><div class="identity"><strong>${esc(user.name)}</strong><span class="role-label">${user.role === 'member' ? 'MEMBER' : user.role === 'group_admin' ? 'GROUP ADMIN' : 'MAIN ADMIN'}</span></div><form method="post" action="/logout"><input type="hidden" name="_csrf" value="${esc(user.csrf_token || '')}"><button class="ghost">Log out</button></form></div>${user.role === 'member' ? `<nav class="nav">${[['/home', 'Home'], ['/check-in', 'Check in'], ['/course', 'Course'], ['/profile', 'Profile'], ['/about', 'About']].map(([href, label]) => `<a href="${href}" data-tooltip="${navDescriptions[href] || label}"${href === current ? ' class="on" aria-current="page"' : ''}>${icon(icons[href])}<span>${label}</span></a>`).join('')}</nav>` : ''}`;

// One fixed menu per role, so it is the same on every page.
const mainMenu = [['/admin', 'Overview'], ['/admin/invites', 'Invitations'], ['/admin/course', 'Course content'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']];
const groupMenu = [['/admin', 'Requests'], ['/admin/invites', 'Invitations'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']];

const tabs = (current, items) => { const navItems = items.some(([href]) => href === '/admin/audit') ? mainMenu : groupMenu; return `<nav class="tabs" id="admin-navigation" aria-label="Administration navigation">${navItems.map(([href, label]) => href === current ? `<strong aria-current="page" data-tooltip="${navDescriptions[href] || label}">${icon(icons[href] || '')}<span>${label}</span></strong>` : `<a href="${href}" data-tooltip="${navDescriptions[href] || label}">${icon(icons[href] || '')}<span>${label}</span></a>`).join('')}</nav>`; };

const post1 = (action, fields, label, className = '', csrf = '') => `<form method="post" action="${action}">${Object.entries({ ...fields, _csrf: csrf }).map(([key, value]) => `<input type="hidden" name="${key}" value="${esc(value)}">`).join('')}<button class="${className}">${label}</button></form>`;

module.exports = { esc, page, bar, tabs, post1 };
