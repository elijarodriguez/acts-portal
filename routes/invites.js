'use strict';

async function handleInvites(ctx) {
  const { p, post, me, form, u0, res, Q, A, R, send, go, deny, log, page, bar, tabs, post1, esc, csrfField, randomToken, sha, hashPw, check, errPage } = ctx;
  // Problems are shown on the join form itself, with the name and email kept.
  const joinForm = (code, problems = [], name = '', email = '', token = (u0.searchParams.get('token') || '').trim()) => send(res, code, page('Join your group', `<div class="auth-card"><span class="t">MEMBER INVITATION</span><h1>Join your group</h1><p>Create your member account.</p>${problems.length ? `<div class="notice" role="alert">${problems.map(x => esc(x)).join('<br>')}</div>` : ''}<form method="post" action="/invite"><input type="hidden" name="token" value="${esc(token)}">${csrfField(me ? me.csrf_token : '')}<label>Full name<input name="name" required maxlength="100" autocomplete="name" value="${esc(name)}"></label><label>Email<input name="email" type="email" required maxlength="200" autocomplete="email" value="${esc(email)}"></label><label>Password <span class="label-help">12 or more characters</span><input name="password" type="password" minlength="12" required autocomplete="new-password"></label><label class="check"><input type="checkbox" name="consent" value="yes" required><span>I have read the <a href="/privacy" target="_blank" rel="noopener">privacy notice</a> and agree to it and the <a href="/terms" target="_blank" rel="noopener">terms of use</a>.</span></label><button>Create account</button></form></div>`));
  if (p === '/invite' && !post) {
    const token = (u0.searchParams.get('token') || '').trim();
    if (!/^[a-f0-9]{64}$/.test(token)) return send(res, 400, page('Invalid invitation', '<h1>Invalid invitation</h1><p>This invitation link is not valid.</p>'));
    const invite = (await Q('select i.id,i.max_uses,i.use_count from member_invites i where i.token_hash=? and i.use_count<i.max_uses and i.revoked_at is null and i.expires_at>?', sha(token), Date.now()));
    if (!invite) return send(res, 410, page('Invitation expired', '<h1>Invitation unavailable</h1><p>This invitation has expired, been used, or been revoked.</p>'));
    return joinForm(200);
  }
  if (p === '/invite' && post) {
    if (ctx.overLimit('invite|' + ctx.clientIp(ctx.req), 200, 3600e3) || ctx.overLimit('invite|all', 1000, 3600e3)) return ctx.tooMany(res);
    const token = (form.token || '').trim(), invite = (await Q('select i.id,i.group_id,i.max_uses,i.use_count from member_invites i where i.token_hash=? and i.use_count<i.max_uses and i.revoked_at is null and i.expires_at>?', sha(token), Date.now()));
    if (!invite) return send(res, 410, page('Invitation expired', '<h1>Invitation unavailable</h1><p>This invitation has expired, been used, or been revoked.</p>'));
    const name=(form.name||'').trim(), email=(form.email||'').trim().toLowerCase(), password=form.password||'', errors=(await check(name,email,password,String(invite.group_id)));
    if (form.consent !== 'yes') errors.push('Please tick the box to agree to the privacy notice.');
    if (errors.length) return joinForm(400, errors, name, email, token);
    // A removed or rejected member may return, but only with the old password.
    const old = (await Q('select id,role,status,pw from users where email=?', email));
    if (old && !(old.role === 'member' && (old.status === 'removed' || old.status === 'rejected') && ctx.checkPw(password, old.pw))) return joinForm(409, ['This email cannot be used for a new account. Try another email, or sign in.'], name, email, token);
    let userId;
    if (old) {
      userId = old.id;
      (await R("update users set name=?,group_id=?,status='pending',requested_at=current_timestamp where id=?", name, invite.group_id, userId));
      (await R('delete from sessions where user_id=?', userId));
    } else userId = Number((await R("insert into users(name,email,pw,group_id,status,requested_at) values(?,?,?,?,'pending',current_timestamp)", name, email, hashPw(password), invite.group_id)).lastInsertRowid);
    const updated=(await R('update member_invites set use_count=use_count+1,used_at=case when use_count+1>=max_uses then ? else used_at end,redeemed_user_id=? where id=? and use_count<max_uses and revoked_at is null and expires_at>?',Date.now(),userId,invite.id,Date.now()));
    if (!updated.changes) { if (!old) (await R('delete from users where id=?',userId)); return send(res,409,page('Invitation unavailable','<h1>Invitation unavailable</h1><p>This invitation was already used.</p>')); }
    (await log(userId,'privacy_accepted','draft notice'));
    (await log(userId,'invite_redeemed',`invite ${invite.id} group ${invite.group_id}`));
    (await log(userId,'invite_registration_pending',`invite ${invite.id} group ${invite.group_id}`));
    // A reusable status link is separate from authentication and is stored only as a hash.
    const statusToken = randomToken(), statusExpiry = Date.now() + 14 * 24 * 60 * 60 * 1000;
    (await R('update registration_status_tokens set revoked_at=? where user_id=? and revoked_at is null', Date.now(), userId));
    (await R('insert into registration_status_tokens(user_id,token_hash,expires_at) values(?,?,?)', userId, sha(statusToken), statusExpiry));
    return go(res, '/registration-status?token=' + statusToken, { 'Referrer-Policy': 'no-referrer' });
  }
  if (p === '/admin/invites' && !post) {
    if (!me) return go(res,'/login'); if (me.role !== 'group_admin' && me.role !== 'main_admin') return deny(res);
    const groupId=me.role==='main_admin'&&/^\d+$/.test(u0.searchParams.get('group')||'')?Number(u0.searchParams.get('group')):(me.group_id||(await Q('select id from groups order by id limit 1')).id), g=(await Q('select name from groups where id=?',groupId)), rows=(await A('select id,expires_at,used_at,revoked_at,created_at,max_uses,use_count from member_invites where group_id=? order by id desc',groupId));
    // Active links are what an admin usually needs, so they are the default view.
    const filters = { active: 'Active', used: 'Used up', expired: 'Expired', cancelled: 'Cancelled', all: 'All' };
    const asked = u0.searchParams.get('status'), status = Object.hasOwn(filters, asked || '') ? asked : 'active';
    const stateOf = i => i.revoked_at ? 'cancelled' : i.use_count >= i.max_uses ? 'used' : Number(i.expires_at) <= Date.now() ? 'expired' : 'active';
    const day = value => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', month: 'short', day: 'numeric' }).format(value);
    const link = (name, more) => `/admin/invites?status=${name}${me.role === 'main_admin' ? '&group=' + groupId : ''}${more ? '&show=' + more : ''}`;
    const matching = rows.filter(i => status === 'all' || stateOf(i) === status);
    const shown = Math.max(10, /^\d+$/.test(u0.searchParams.get('show') || '') ? Number(u0.searchParams.get('show')) : 10);
    const chips = `<nav class="invite-filters" aria-label="Filter invitations">${Object.entries(filters).map(([name, label]) => `<a href="${link(name)}"${name === status ? ' aria-current="true"' : ''}>${label} <b>${name === 'all' ? rows.length : rows.filter(i => stateOf(i) === name).length}</b></a>`).join('')}</nav>`;
    const items = matching.slice(0, shown).map(i => { const state = stateOf(i); return `<li><span class="invite-state ${state}">${filters[state]}</span><span class="invite-info"><strong>${i.use_count}/${i.max_uses} used</strong><small>Made ${day(new Date(String(i.created_at).replace(' ', 'T') + 'Z'))} · ${state === 'expired' ? 'ended' : 'expires'} ${day(Number(i.expires_at))}</small></span>${state === 'active' ? post1('/admin/invites/revoke', { id: i.id }, 'Cancel', 'ghost', me.csrf_token) : ''}</li>`; }).join('');
    const older = matching.length > shown ? `<a class="btn ghost" href="${link(status, shown + 10)}">Show more</a>` : '';
    const list = chips + (items ? `<ul class="invite-list">${items}</ul>${older}` : `<p class="empty-state">${status === 'active' ? 'No active links. Create one above.' : 'Nothing to show here.'}</p>`);
    const groups=me.role==='main_admin'?`<label class="builder-group">Group<select name="group_id" required>${(await A('select id,name from groups order by id')).map(x=>`<option value="${x.id}"${x.id===groupId?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`:'';
    const choices = [1, 5, 10, 30].map(n => `<label class="use-chip"><input type="radio" name="max_uses" value="${n}"${n === 1 ? ' checked' : ''}><span><b>${n}</b>${n === 1 ? 'person' : 'people'}</span></label>`).join('');
    const builder = `<form method="post" action="/admin/invites" class="builder"><div class="builder-head"><span class="builder-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 6h18v12H3zM3 7l9 7 9-7"/></svg></span><div><h2>New invitation</h2><p data-invite-group>For ${esc(g.name)}</p></div></div>${groups}<fieldset><legend>How many people will use it?</legend><div class="use-chips">${choices}</div></fieldset><label class="use-other">Another number (up to 100)<input name="custom_uses" type="number" min="1" max="100" inputmode="numeric" placeholder="—"></label><p class="builder-note">The link expires in 7 days. You still approve each person.</p><button>Create invitation link</button></form>`;
    return send(res,200,page('Member invitations',`${bar(me)}<h1>Invite members</h1><p>${esc(g.name)}</p>${tabs('/admin/invites',me.role==='main_admin'?[['/admin','Overview'],['/admin/audit','Audit log'],['/admin/certificates','Certificates']]:[['/admin','Requests'],['/admin/invites','Invitations'],['/admin/attendance','Attendance'],['/admin/news','Announcements'],['/admin/schedule','Schedule'],['/admin/members','Members']])}${builder}${me.role==='main_admin'?`<form method="get" action="/admin/invites" class="picker"><label>Show history for<select name="group">${(await A('select id,name from groups order by id')).map(x=>`<option value="${x.id}"${x.id===groupId?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label><button class="ghost">Show</button></form>`:''}<h2>Invitation history</h2>${list}`));
  }
  if (p === '/admin/invites' && post) {
    if (!me || (me.role !== 'group_admin' && me.role !== 'main_admin')) return deny(res);
    const groupId=me.role==='main_admin'&&/^\d+$/.test(form.group_id||'')?Number(form.group_id):me.group_id; if(!(await Q('select id from groups where id=?',groupId)))return send(res,404,page('Group not found','<p>Group not found.</p>')); const maxUses=Math.min(100,Math.max(1,Math.floor(Number(form.custom_uses||form.max_uses))||1)), token=randomToken(), expires=Date.now()+7*24*60*60*1000, result=(await R('insert into member_invites(group_id,token_hash,created_by,expires_at,max_uses) values(?,?,?,?,?)',groupId,sha(token),me.id,expires,maxUses)); const id=Number(result.lastInsertRowid); (await log(me.id,'invite_created',`invite ${id} group ${groupId} expires ${expires}; max uses ${maxUses}`));
    const origin=process.env.PUBLIC_URL||`${process.env.NODE_ENV==='production'?'https':'http'}://${ctx.req.headers.host}`, link=`${origin}/invite?token=${token}`;
    return send(res,200,page('Invitation created',`${bar(me)}<h1>Invitation created</h1><p>Share this link with up to ${maxUses} member${maxUses===1?'':'s'}. It expires in 7 days.</p><div class="item invite-link-card"><code id="invite-link" data-invite-link="${esc(link)}">${esc(link)}</code><div class="invite-actions"><button type="button" class="btn" data-copy-invite>Copy link</button><button type="button" class="btn" data-share-invite>Share</button></div><span class="muted" data-invite-status role="status" aria-live="polite"></span></div><div class="stack"><a class="btn" href="/admin/invites/qr?token=${token}">Show QR code</a><a class="btn" href="/admin/invites">Back to invitations</a></div>`));
  }
  if (p === '/admin/invites/qr' && !post) { if(!me|| (me.role!=='group_admin'&&me.role!=='main_admin'))return deny(res); const token=u0.searchParams.get('token')||'', invite=(await Q('select id from member_invites where token_hash=? and (created_by=? or ?=1) and revoked_at is null and expires_at>?',sha(token),me.id,me.role==='main_admin'?1:0,Date.now())); if(!invite)return send(res,404,page('Invitation unavailable','<p>Invitation unavailable.</p>')); const image=await ctx.QRCode.toDataURL(`${process.env.PUBLIC_URL||`${process.env.NODE_ENV==='production'?'https':'http'}://${ctx.req.headers.host}`}/invite?token=${token}`,{errorCorrectionLevel:'M',margin:2,width:320}); return send(res,200,page('Invitation QR code',`${bar(me)}<h1>Invitation QR code</h1><div class="item qr-card"><img class="qr" src="${image}" alt="Invitation QR code"><p>Scan this code to join the group.</p></div><a class="btn" href="/admin/invites">Back to invitations</a>`)); }
  if (p === '/admin/invites/revoke' && post) { if(!me||(me.role!=='group_admin'&&me.role!=='main_admin'))return deny(res); const id=/^\d+$/.test(form.id||'')?Number(form.id):-1, changed=(await R('update member_invites set revoked_at=? where id=? and (?=1 or group_id=?) and used_at is null and revoked_at is null',Date.now(),id,me.role==='main_admin'?1:0,me.group_id)); if(!changed.changes)return send(res,404,page('Not found','<p>Invitation not found.</p>')); (await log(me.id,'invite_revoked',`invite ${id}`)); return go(res,'/admin/invites'); }
  return false;
}

module.exports = { handleInvites };
