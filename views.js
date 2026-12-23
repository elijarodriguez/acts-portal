'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><link rel="stylesheet" href="/style.css"></head><body><header class="brand"><img class="logo" src="/acts_logo.png" alt="A.C.T.S. logo"><div><div class="bn">A.C.T.S.</div><div class="bs">ALLIANCE OF CHRISTIAN TEAMS IN SAUDI ARABIA</div></div></header><main>${body}</main></body></html>`;

const bar = (user, current) => `<div class="bar"><strong>${esc(user.name)}</strong><form method="post" action="/logout"><button class="ghost">Log out</button></form></div>${user.role === 'member' ? `<nav class="nav">${[['/home', 'Home'], ['/check-in', 'Check in'], ['/course', 'Course'], ['/profile', 'Profile'], ['/about', 'About']].map(([href, label]) => `<a href="${href}"${href === current ? ' class="on"' : ''}>${label}</a>`).join('')}</nav>` : ''}`;

const tabs = (current, items) => `<nav class="tabs">${items.map(([href, label]) => href === current ? `<strong>${label}</strong>` : `<a href="${href}">${label}</a>`).join('')}</nav>`;

const post1 = (action, fields, label, className = '') => `<form method="post" action="${action}">${Object.entries(fields).map(([key, value]) => `<input type="hidden" name="${key}" value="${esc(value)}">`).join('')}<button class="${className}">${label}</button></form>`;

module.exports = { esc, page, bar, tabs, post1 };
