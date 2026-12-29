'use strict';

function createNewsRoute() {
  return async function handleNews(ctx, request) {
    const { p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, today, stamp, newsCheck, upcoming, latest, evHtml, anHtml, errPage, when } = ctx;
    const listPage = kind => kind === 'event' ? '/admin/schedule' : '/admin/news';
    const nid = value => /^\d+$/.test(value || '') ? Number(value) : -1;
    if (p === '/news' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'member') return go(res, '/admin');
      const events = await upcoming(me.group_id, 100);
      const announcements = await latest(me.group_id, 100);
      const scheduleContent = events.map(evHtml).join('') || '<p class="empty-state">Nothing scheduled yet. Your group admin can add the next event.</p>';
      const announcementContent = announcements.map(anHtml).join('') || '<p class="empty-state">No announcements yet. New updates from your group will appear here.</p>';
      send(res, 200, page('News', `${bar(me, '/news')}<header class="news-page-header"><span class="eyebrow">A.C.T.S. COMMUNITY</span><h1>News</h1><p>Stay up to date with your group’s schedules and announcements.</p></header><section class="news-section" aria-labelledby="news-schedule-heading"><div class="news-section-heading"><span class="news-section-mark" aria-hidden="true">▦</span><div><h2 id="news-schedule-heading">Schedule</h2><p>Upcoming church activities</p></div><span class="news-count" aria-label="${events.length} upcoming events">${events.length}</span></div><div class="news-list">${scheduleContent}</div></section><section class="news-section" aria-labelledby="news-announcements-heading"><div class="news-section-heading"><span class="news-section-mark news-section-mark-announcement" aria-hidden="true">✦</span><div><h2 id="news-announcements-heading">Announcements</h2><p>Updates from your group</p></div><span class="news-count" aria-label="${announcements.length} announcements">${announcements.length}</span></div><div class="news-list">${announcementContent}</div></section>`));
      return true;
    }
    if (p === '/admin/news' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'group_admin') return deny(res);
      const g = (await Q('select name from groups where id=?', me.group_id));
      const t = tabs(p, [['/admin', 'Requests'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']]);
      const msg = { saved: 'Saved.', deleted: 'Deleted.' }[u0.searchParams.get('msg')];
      const ans = (await A("select * from news where group_id=? and kind='announcement' order by id desc", me.group_id));
      const row = x => `<div class="card"><span>${esc(x.title)}<br><span class="muted">Posted ${esc(stamp(x.created_at))}</span></span><a class="btn pad" href="/admin/news/edit?id=${x.id}">Edit</a></div>`;
      send(res, 200, page('Announcements', `${bar(me)}<h1>Announcements</h1><p>${esc(g.name)}</p>${t}${msg ? `<p><strong>${msg}</strong></p>` : ''}<h2 class="sr-only">Post an announcement</h2><form method="post" action="/admin/news/add" class="composer"><input type="hidden" name="kind" value="announcement"><div class="composer-head"><span class="avatar" aria-hidden="true">${esc(String(me.name).trim().charAt(0).toUpperCase())}</span><input name="title" aria-label="Title" placeholder="Title" required maxlength="120"></div><textarea name="body" aria-label="Message" placeholder="Share an announcement with your group…" required maxlength="2000"></textarea><div class="composer-actions"><button>Post</button></div></form><h2>Announcements</h2>${ans.map(row).join('') || '<p>None yet.</p>'}`));
      return true;
    }
    if (p === '/admin/schedule' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'group_admin') return deny(res);
      const g = (await Q('select name from groups where id=?', me.group_id));
      const t = tabs(p, [['/admin', 'Requests'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']]);
      const msg = { saved: 'Saved.', deleted: 'Deleted.' }[u0.searchParams.get('msg')];
      const day = today();
      const coming = (await A("select * from news where group_id=? and kind='event' and event_date>=? order by event_date,event_time", me.group_id, day));
      const past = (await A("select * from news where group_id=? and kind='event' and event_date<? order by event_date desc,event_time desc", me.group_id, day));
      const asked = /^\d+$/.test(u0.searchParams.get('past') || '') ? Number(u0.searchParams.get('past')) : 10, shown = Math.max(10, asked);
      const row = x => `<div class="card"><span><strong>${esc(x.title)}</strong>${when(x.event_date, x.event_time, x.place)}</span><a class="btn pad" href="/admin/news/edit?id=${x.id}">Edit</a></div>`;
      const older = past.length > shown ? `<a class="btn pad" href="/admin/schedule?past=${shown + 10}">Show older events</a>` : '';
      const pastRows = past.length ? `<h2>Past events (${past.length})</h2>${past.slice(0, shown).map(row).join('')}${older}` : '';
      send(res, 200, page('Schedule', `${bar(me)}<h1>Schedule</h1><p>${esc(g.name)}</p>${t}${msg ? `<p><strong>${msg}</strong></p>` : ''}<h2 class="sr-only">Add to the schedule</h2><form method="post" action="/admin/news/add" class="composer"><input type="hidden" name="kind" value="event"><div class="composer-head"><span class="avatar" aria-hidden="true">${esc(String(me.name).trim().charAt(0).toUpperCase())}</span><input name="title" aria-label="Title" placeholder="Event title" required maxlength="120"></div><textarea name="body" aria-label="Notes" placeholder="Add details for your group… (optional)" maxlength="1000"></textarea><div class="chips"><label class="chip">Date<input name="date" type="date" required></label><label class="chip">Time<input name="time" type="time"></label><label class="chip chip-wide">Location<input name="place" maxlength="120" placeholder="Where is it?"></label></div><div class="composer-actions"><button>Post</button></div></form><h2>Upcoming events</h2>${coming.map(row).join('') || '<p>Nothing scheduled yet.</p>'}${pastRows}`));
      return true;
    }
    if (p === '/admin/news/add' && post) {
      if (!me || me.role !== 'group_admin') return deny(res);
      const kind = form.kind;
      if (kind !== 'announcement' && kind !== 'event') return send(res, 400, page('Check details', '<p>Unknown type.</p>'));
      const { errs, v } = newsCheck(kind, form);
      if (errs.length) return send(res, 400, page('Check details', `<h1>Please fix this</h1>${errs.map(x => `<p>${esc(x)}</p>`).join('')}`));
      const id = Number((await R('insert into news(group_id,kind,title,body,place,event_date,event_time,created_by) values(?,?,?,?,?,?,?,?)', me.group_id, kind, v.title, v.body, v.place, v.date, v.time, me.id)).lastInsertRowid);
      (await log(me.id, 'news_created', `${kind} ${id}`)); go(res, listPage(kind) + '?msg=saved'); return true;
    }
    if (p === '/admin/news/edit' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'group_admin') return deny(res);
      const n = (await Q('select * from news where id=? and group_id=?', nid(u0.searchParams.get('id')), me.group_id));
      if (!n) return send(res, 404, page('Not found', '<p>Not found.</p>'));
      const ev = n.kind === 'event';
      send(res, 200, page('Edit', `${bar(me)}<h1>Edit ${ev ? 'schedule entry' : 'announcement'}</h1><form method="post" action="/admin/news/edit"><input type="hidden" name="id" value="${n.id}"><label>Title<input name="title" required maxlength="120" value="${esc(n.title)}"></label>${ev ? `<label>Date<input name="date" type="date" required value="${esc(n.event_date)}"></label><label>Time<input name="time" type="time" value="${esc(n.event_time)}"></label><label>Location<input name="place" maxlength="120" value="${esc(n.place)}"></label>` : ''}<label>${ev ? 'Notes' : 'Message'}<textarea name="body" maxlength="2000"${ev ? '' : ' required'}>${esc(n.body)}</textarea></label><button>Save</button></form><h2>Delete</h2><p>Deleting removes it for everyone in your group.</p>${post1('/admin/news/delete', { id: n.id }, 'Delete', 'danger', me.csrf_token)}<a class="btn" href="${listPage(n.kind)}">Cancel</a>`));
      return true;
    }
    if (p === '/admin/news/edit' && post) {
      if (!me || me.role !== 'group_admin') return deny(res);
      const id = nid(form.id), n = (await Q('select * from news where id=? and group_id=?', id, me.group_id));
      if (!n) return send(res, 404, page('Not found', '<p>Not found.</p>'));
      const { errs, v } = newsCheck(n.kind, form);
      if (errs.length) return send(res, 400, page('Check details', `<h1>Please fix this</h1>${errs.map(x => `<p>${esc(x)}</p>`).join('')}`));
      (await R('update news set title=?,body=?,place=?,event_date=?,event_time=?,updated_at=current_timestamp where id=? and group_id=?', v.title, v.body, v.place, v.date, v.time, id, me.group_id));
      (await log(me.id, 'news_edited', `${n.kind} ${id}`)); go(res, listPage(n.kind) + '?msg=saved'); return true;
    }
    if (p === '/admin/news/delete' && post) {
      if (!me || me.role !== 'group_admin') return deny(res);
      const id = nid(form.id), n = (await Q('select kind from news where id=? and group_id=?', id, me.group_id));
      if (!n) return send(res, 404, page('Not found', '<p>Not found.</p>'));
      (await R('delete from news where id=? and group_id=?', id, me.group_id));
      (await log(me.id, 'news_deleted', `${n.kind} ${id}`)); go(res, listPage(n.kind) + '?msg=deleted'); return true;
    }
    return false;
  };
}

module.exports = { createNewsRoute };
