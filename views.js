'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const page = (title, body) => {
  const match = /name="_csrf" value="([^"]*)"/.exec(body);
  const securedBody = match ? body.replace(/<form method="post"([^>]*)>/g, `<form method="post"$1><input type="hidden" name="_csrf" value="${match[1]}">`) : body;
  // Only signed-in pages (they carry the identity bar) may name the organization.
  const neutral = !securedBody.includes('<div class="bar">');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${neutral ? 'Member Portal' : esc(title)}</title><link rel="stylesheet" href="/style.css?v=5"></head><body>${neutral ? '' : '<header class="brand"><img class="logo" src="/acts_logo.png" alt="A.C.T.S. logo"><div><div class="bn">A.C.T.S.</div><div class="bs">ALLIANCE OF CHRISTIAN TEAMS IN SAUDI ARABIA</div></div></header>'}<main>${securedBody}</main><script src="/app.js?v=4" defer></script></body></html>`;
};

const bar = (user, current) => `<div class="bar"><div class="identity"><strong>${esc(user.name)}</strong><span class="role-label">${user.role === 'member' ? 'MEMBER' : user.role === 'group_admin' ? 'GROUP ADMIN' : 'MAIN ADMIN'}</span></div><form method="post" action="/logout"><input type="hidden" name="_csrf" value="${esc(user.csrf_token || '')}"><button class="ghost">Log out</button></form></div>${user.role === 'member' ? `<nav class="nav">${[['/home', 'Home'], ['/check-in', 'Check in'], ['/course', 'Course'], ['/profile', 'Profile'], ['/about', 'About']].map(([href, label]) => `<a href="${href}"${href === current ? ' class="on"' : ''}>${label}</a>`).join('')}</nav>` : ''}`;

const tabs = (current, items) => { const navItems = items.some(([href]) => href === '/admin/course') ? items : items.some(([href]) => href === '/admin/audit') ? [['/admin', 'Overview'], ['/admin/invites', 'Invitations'], ['/admin/course', 'Course content'], ...items.filter(([href]) => href !== '/admin')] : items; return `<nav class="tabs" id="admin-navigation" aria-label="Administration navigation">${navItems.map(([href, label]) => href === current ? `<strong aria-current="page">${label}</strong>` : `<a href="${href}">${label}</a>`).join('')}</nav>`; };

const post1 = (action, fields, label, className = '', csrf = '') => `<form method="post" action="${action}">${Object.entries({ ...fields, _csrf: csrf }).map(([key, value]) => `<input type="hidden" name="${key}" value="${esc(value)}">`).join('')}<button class="${className}">${label}</button></form>`;

module.exports = { esc, page, bar, tabs, post1 };
