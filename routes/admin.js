'use strict';

// Returns false when the request is not one of these routes.
async function handleAdmin(ctx) {
  const av = name => `<span class="avatar" aria-hidden="true">${String(name).trim().charAt(0).toUpperCase().replace(/[<&>"']/g, '')}</span>`;
  const { p, post, me, form, u0, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, today, stamp } = ctx;
    if (p === '/admin' || p === '/admin/members') {
      if (!me) return go(res, '/login');
      const msg = { added: 'Group admin added.', demoted: 'Group admin removed. They are now a member of their group.', removed: 'Member removed.', approved: 'Member approved successfully.', rejected: 'Request rejected successfully.' }[u0.searchParams.get('msg')];
      const note = msg ? `<p><strong>${msg}</strong></p>` : '';
      if (me.role === 'group_admin') {
        const g = (await Q('select name from groups where id=?', me.group_id));
        const t = tabs(p, [['/admin', 'Requests'], ['/admin/invites', 'Invitations'], ['/admin/attendance', 'Attendance'], ['/admin/news', 'Announcements'], ['/admin/schedule', 'Schedule'], ['/admin/members', 'Members']]);
        if (p === '/admin/members') {
          const rows = (await A("select id,name,email,status,joined_at from users where group_id=? and status='approved' and role='member' order by name", me.group_id));
          return send(res, 200, page('Members', `${bar(me)}<h1>Members</h1><p>${esc(g.name)}</p>${t}${note}${rows.map(r => `<div class="card person">${av(r.name)}<span><strong>${esc(r.name)}</strong><br>${esc(r.email)}<br><span class="muted">Joined ${esc(r.joined_at ? stamp(r.joined_at) : 'date unavailable')} · ${esc(r.status)}</span></span><a class="btn pad" href="/admin/remove?id=${r.id}">Remove</a></div>`).join('') || '<p>No members yet.</p>'}`));
        }
        const rows = (await A("select id,name,email,requested_at from users where group_id=? and status='pending' and role='member' order by requested_at,id", me.group_id));
        const approvedCount = (await Q("select count(*) n from users where group_id=? and status='approved' and role='member'", me.group_id)).n;
        const serviceCount = (await Q("select count(*) n from services where group_id=? and status='scheduled' and service_date>=?", me.group_id, today())).n;
        const btn = (id, d, tx) => post1('/admin/decide', { id, decision: d }, tx, d === 'reject' ? 'ghost' : '', me.csrf_token);
        return send(res, 200, page('Requests', `${bar(me)}<h1>Group overview</h1><p>${esc(g.name)}</p>${t}<div class="overview-stats"><div class="overview-stat"><span>Pending requests</span><strong>${rows.length}</strong></div><div class="overview-stat"><span>Approved members</span><strong>${approvedCount}</strong></div><div class="overview-stat"><span>Upcoming services</span><strong>${serviceCount}</strong></div></div>${note}<h2>Pending requests</h2>${rows.map(r => `<div class="card person">${av(r.name)}<span><strong>${esc(r.name)}</strong><br>${esc(r.email)}<br><span class="muted">Requested ${esc(r.requested_at || 'date unavailable')}</span></span><span class="row2">${btn(r.id, 'approve', 'Approve')}${btn(r.id, 'reject', 'Reject')}</span></div>`).join('') || '<p class="empty-state">No pending requests. New requests will appear here.</p>'}`));
      }
      if (me.role === 'main_admin' && p === '/admin') {
        const rows = (await A("select g.name, (select count(*) from users where group_id=g.id and role='member' and status='approved') a, (select count(*) from users where group_id=g.id and status='pending') p, (select count(*) from news where group_id=g.id) n, (select count(*) from attendance at join services sv on sv.id=at.service_id where sv.group_id=g.id and at.status='present') att, (select count(*) from member_course_progress cp join users u on u.id=cp.member_id where u.group_id=g.id and cp.finished=1) prog from groups g"));
        const admins = (await A("select u.id,u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='group_admin' and u.status='approved' order by g.name,u.name"));
        const members = (await A("select u.id,u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='member' and u.status='approved' order by g.name,u.name"));
        const waiting = (await A("select u.id,u.name,u.email,g.name gname from users u join groups g on g.id=u.group_id where u.role='member' and u.status='pending' order by u.requested_at,u.id"));
        const requestCards = waiting.map(r => `<div class="card searchable person">${av(r.name)}<span><strong>${esc(r.name)}</strong><br>${esc(r.email)}<br><span class="muted">${esc(r.gname)}</span></span><span class="row2">${post1('/admin/decide', { id: r.id, decision: 'approve' }, 'Approve', '', me.csrf_token)}${post1('/admin/decide', { id: r.id, decision: 'reject' }, 'Reject', 'ghost', me.csrf_token)}</span></div>`).join('') || '<p class="empty-state">No pending requests.</p>';
        const totalMembers = members.length, pendingRequests = (await Q("select count(*) n from users where role='member' and status='pending'")).n, activeGroups = rows.length;
        const presentAttendance = (await Q("select count(*) n from attendance a join services s on s.id=a.service_id where a.status='present'")).n;
        const finishedProgress = (await Q("select count(*) n from member_course_progress where finished=1")).n;
        const progressPercent = totalMembers ? Math.round((finishedProgress / (totalMembers * 22)) * 100) : 0;
        const memberOpts = members.reduce((html, member, index, list) => {
          const previous = list[index - 1];
          if (!previous || previous.gname !== member.gname) html += `${previous ? '</optgroup>' : ''}<optgroup label="${esc(member.gname)}">`;
          html += `<option value="${member.id}">${esc(member.name)} — ${esc(member.email)}</option>`;
          return index === list.length - 1 ? html + '</optgroup>' : html;
        }, '');
        return send(res, 200, page('All groups', `${bar(me)}<h1>Administrator overview</h1>${tabs('/admin', [['/admin', 'Overview'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']])}<div class="overview-stats"><div class="overview-stat"><span>Members</span><strong>${totalMembers}</strong></div><div class="overview-stat"><span>Pending requests</span><strong>${pendingRequests}</strong></div><div class="overview-stat"><span>Active groups</span><strong>${activeGroups} / 15</strong></div><div class="overview-stat"><span>Group admins</span><strong>${admins.length}</strong></div><div class="overview-stat"><span>Present records</span><strong>${presentAttendance}</strong></div><div class="overview-stat"><span>Course progress</span><strong>${progressPercent}%</strong></div></div>${note}<h2>Pending requests</h2><label class="attendance-search">Search requests<input type="search" data-member-search="#request-list" placeholder="Search by name, email or group" autocomplete="off"></label><div id="request-list" class="attendance-list">${requestCards}</div><h2>Group admins</h2><label class="attendance-search">Search group admins<input type="search" data-member-search="#admin-list" placeholder="Search by name, email or group" autocomplete="off"></label><div id="admin-list" class="attendance-list">${admins.map(a => `<div class="card searchable person">${av(a.name)}<span><strong>${esc(a.name)}</strong><br>${esc(a.email)}<br><span class="muted">${esc(a.gname)}</span></span><a class="btn pad" href="/admin/remove-admin?id=${a.id}">Remove admin</a></div>`).join('') || '<p class="empty-state">No group admins yet.</p>'}</div><h2>Promote a member to group admin</h2><p class="muted">Only approved members can be promoted, and they remain assigned to their current group.</p><form method="post" action="/admin/add-admin" class="composer"><label class="attendance-search">Search members<input type="search" data-option-search="#promote-member" placeholder="Search by name or email" autocomplete="off"></label><label>Member<select id="promote-member" name="member" required><option value="">Choose a member</option>${memberOpts}</select></label><button>Promote to group admin</button></form><details class="fold groups-fold"><summary>Group summary (${rows.length} groups)</summary><div class="table-wrap"><table class="groups"><thead><tr><th scope="col">Group</th><th scope="col">Members</th><th scope="col">Waiting</th><th scope="col">Posts</th><th scope="col">Present</th><th scope="col">Sessions</th></tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${esc(r.name)}</th><td>${r.a}</td><td>${r.p}</td><td>${r.n}</td><td>${r.att}</td><td>${r.prog}</td></tr>`).join('')}</tbody></table></div></details>`));
      }
      return deny(res);
    }
    if (p === '/admin/certificates' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'main_admin') return deny(res);
      const members = (await A("select u.id,u.name,u.email,g.name gname,(select count(*) from member_course_progress cp where cp.member_id=u.id and cp.finished=1) finished from users u left join groups g on g.id=u.group_id where u.role='member' and u.status='approved' order by g.name,u.name"));
      const rows = members.map(m => `<div class="card searchable person">${av(m.name)}<span><strong>${esc(m.name)}</strong><br>${esc(m.email)}<br><span class="muted">${esc(m.gname || 'No group')} · ${m.finished} of 22 sessions</span></span>${m.finished >= 22 ? '<span class="status-approved">Eligible</span>' : '<span class="course-state">Incomplete</span>'}</div>`).join('');
      return send(res, 200, page('Certificates', `${bar(me)}<h1>Certificates</h1>${tabs('/admin/certificates', [['/admin', 'Overview'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']])}<p>Members become eligible after completing all 22 sessions.</p><label class="attendance-search">Search members<input type="search" data-member-search="#certificate-list" placeholder="Search by name, email or group" autocomplete="off"></label><div id="certificate-list" class="attendance-list">${rows || '<p>No approved members yet.</p>'}</div>`));
    }
    if (p === '/admin/audit' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'main_admin') return deny(res);
      const action = (u0.searchParams.get('action') || '').trim(), actor = (u0.searchParams.get('actor') || '').trim(), pageNumber = Math.max(1, Number(u0.searchParams.get('page') || 1) || 1), offset = (pageNumber - 1) * 25;
      const entries = (await A("select a.at,a.action,a.detail,u.name actor from audit a left join users u on u.id=a.user_id where a.action like ? and coalesce(u.name,'System') like ? order by a.id desc limit 25 offset ?", `%${action}%`, `%${actor}%`, offset));
      const query = (next) => `/admin/audit?action=${encodeURIComponent(action)}&actor=${encodeURIComponent(actor)}&page=${next}`;
      return send(res, 200, page('Audit log', `${bar(me)}<h1>Audit log</h1>${tabs('/admin/audit', [['/admin', 'Overview'], ['/admin/audit', 'Audit log'], ['/admin/certificates', 'Certificates']])}<form class="filter-form composer" method="get"><label>Action<input name="action" value="${esc(action)}" placeholder="login, attendance..."></label><label>Actor<input name="actor" value="${esc(actor)}" placeholder="Name"></label><button>Filter</button></form>${entries.map(a => `<div class="item"><span class="t">${esc(a.action)}</span><p>${esc(a.detail)}</p><p class="muted">${esc(a.actor || 'System')} · ${esc(a.at)}</p></div>`).join('') || '<p>No audit events found.</p>'}<div class="pagination">${pageNumber > 1 ? `<a class="btn pad" href="${query(pageNumber - 1)}">Previous</a>` : ''}${entries.length === 25 ? `<a class="btn pad" href="${query(pageNumber + 1)}">Next</a>` : ''}</div>`));
    }
    if (p === '/admin/decide' && post) {
      if (!me || (me.role !== 'group_admin' && me.role !== 'main_admin')) return deny(res);
      const st = form.decision === 'approve' ? 'approved' : form.decision === 'reject' ? 'rejected' : null;
      const id = /^\d+$/.test(form.id || '') ? Number(form.id) : -1;
      const r = st && (await R("update users set status=?,joined_at=case when ?='approved' then current_timestamp else joined_at end where id=? and (?='main_admin' or group_id=?) and role='member' and status='pending'", st, st, id, me.role, me.group_id));
      if (!r || !r.changes) return send(res, 404, page('Not found', '<p>Request not found.</p>'));
      (await log(me.id, 'request_' + st, 'user ' + id));
      return go(res, `/admin?msg=${st === 'approved' ? 'approved' : 'rejected'}`);
    }
    if (p === '/admin/remove' && !post) {
      if (!me || me.role !== 'group_admin') return deny(res);
      const q = u0.searchParams.get('id') || '', id = /^\d+$/.test(q) ? Number(q) : -1;
      const m = (await Q("select id,name from users where id=? and group_id=? and role='member' and status='approved'", id, me.group_id));
      if (!m) return send(res, 404, page('Not found', '<p>Member not found.</p>'));
      return send(res, 200, page('Remove member', `${bar(me)}<h1>Remove ${esc(m.name)}?</h1><p>This ends their access right away. They will no longer be able to log in.</p>${post1('/admin/remove', { id: m.id }, 'Remove member', 'danger', me.csrf_token)}<a class="btn" href="/admin/members">Cancel</a>`));
    }
    if (p === '/admin/remove' && post) {
      if (!me || me.role !== 'group_admin') return deny(res);
      const id = /^\d+$/.test(form.id || '') ? Number(form.id) : -1;
      const r = (await R("update users set status='removed' where id=? and group_id=? and role='member' and status='approved'", id, me.group_id));
      if (!r.changes) return send(res, 404, page('Not found', '<p>Member not found.</p>'));
      (await R('delete from sessions where user_id=?', id));
      (await log(me.id, 'member_removed', 'user ' + id));
      return go(res, '/admin/members?msg=removed');
    }
    if (p === '/admin/add-admin' && post) {
      if (!me || me.role !== 'main_admin') return deny(res);
      const id = /^\d+$/.test(form.member || '') ? Number(form.member) : -1;
      const member = (await Q("select id,group_id from users where id=? and role='member' and status='approved'", id));
      if (!member) return send(res, 404, page('Member not found', '<p>Choose an approved member.</p><p><a href="/admin">Back</a></p>'));
      (await R("update users set role='group_admin' where id=? and role='member' and status='approved'", id));
      (await log(me.id, 'group_admin_added', `user ${id} group ${member.group_id}`));
      return go(res, '/admin?msg=added');
    }
    if (p === '/admin/remove-admin') {
      if (!me || me.role !== 'main_admin') return deny(res);
      const raw = post ? form.id : u0.searchParams.get('id'), id = /^\d+$/.test(raw || '') ? Number(raw) : -1;
      const admin = (await Q("select u.id,u.name,u.group_id,g.name gname from users u join groups g on g.id=u.group_id where u.id=? and u.role='group_admin' and u.status='approved'", id));
      if (!admin) return send(res, 404, page('Not found', '<p>Group admin not found.</p><p><a href="/admin">Back</a></p>'));
      if (!post) return send(res, 200, page('Remove group admin', `${bar(me)}<h1>Remove ${esc(admin.name)} as group admin?</h1><p>They stay a member of ${esc(admin.gname)} but can no longer manage it.</p>${post1('/admin/remove-admin', { id: admin.id }, 'Remove admin', 'danger', me.csrf_token)}<a class="btn" href="/admin">Cancel</a>`));
      (await R("update users set role='member' where id=? and role='group_admin'", id));
      (await R('delete from sessions where user_id=?', id));
      (await log(me.id, 'group_admin_removed', `user ${id} group ${admin.group_id}`));
      return go(res, '/admin?msg=demoted');
    }
  return false;
}

module.exports = { handleAdmin };
