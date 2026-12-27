'use strict';

// Returns false when the request is not one of these routes.
async function handleCourse(ctx) {
  const { when, p, post, me, form, u0, req, res, Q, A, R, send, go, deny, log, page, bar, tabs, esc, storage, courseRepo, stamp, fs, PDFDocument, QRCode, resolveCertificate } = ctx;
    if (p === '/certificate' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'member') return deny(res);
      const finished = Q('select count(*) n from member_course_progress where member_id=? and finished=1', me.id).n;
      if (finished < 22) return send(res, 403, page('Certificate unavailable', `<div class="state-card error-state"><span class="t">CERTIFICATE LOCKED</span><h1>Complete all 22 sessions first</h1><p>You have completed ${finished} of 22 sessions.</p><a class="btn" href="/course">Return to course</a></div>`));
      // The course is complete when the last of the 22 sessions was finished (shown in Saudi time).
    const last = Q('select max(finished_at) at from member_course_progress where member_id=? and finished=1', me.id).at;
    const completed = last ? new Date(String(last).replace(' ', 'T') + 'Z') : new Date();
    const completedOn = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: 'long', day: 'numeric' }).format(completed);
    const reference = `ACTS-${new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric' }).format(completed)}-${String(me.id).padStart(4, '0')}`;
      const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      await new Promise(resolve => { doc.on('end', resolve); resolveCertificate(doc, me, reference, completedOn); });
      const pdf = Buffer.concat(chunks);
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="acts-certificate-${reference}.pdf"`, 'Content-Length': pdf.length, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(pdf);
    }

    if (p === '/course/video' && !post) {
      if (!me) return send(res, 401, page('Log in required', '<h1>Log in required</h1><p>Please log in to watch this session.</p>'));
      if (me.role !== 'member') return deny(res);
      const number = Number(u0.searchParams.get('session'));
      const session = Q('select id,session_number,video_key from course_sessions where session_number=?', number);
      if (!session || !Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Video not found', '<h1>Video not found</h1>'));
      if (number > 1) {
        const progress = Q('select count(*) n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=1 and cs.session_number<?', me.id, number);
        if (!progress || progress.n < number - 1) return send(res, 403, page('Session locked', `<h1>Session locked</h1><p>Finish Session ${number - 1} first.</p>`));
      }
      const filePath = storage.localPath(session.video_key);
      if (storage.kind === 'supabase') return go(res, await storage.getPlaybackUrl(session.video_key));
      if (!filePath) return send(res, 404, page('Video unavailable', '<h1>Video unavailable</h1><p>This demo video has not been uploaded yet.</p>'));
      const stat = fs.statSync(filePath);
      const range = req.headers.range;
      const commonHeaders = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match) return send(res, 416, page('Invalid video range', '<h1>Invalid video range</h1>'));
        const start = match[1] ? Number(match[1]) : 0;
        const requestedEnd = match[2] ? Number(match[2]) : stat.size - 1;
        const end = Math.min(requestedEnd, stat.size - 1);
        if (start >= stat.size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
        res.writeHead(206, { ...commonHeaders, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${stat.size}` });
        return fs.createReadStream(filePath, { start, end }).pipe(res);
      }
      res.writeHead(200, { ...commonHeaders, 'Content-Length': stat.size });
      return fs.createReadStream(filePath).pipe(res);
    }

    if (p === '/course/download' && !post) {
      if (!me) return send(res, 401, page('Log in required', '<h1>Log in required</h1><p>Please log in to download this session.</p>'));
      if (me.role !== 'member') return deny(res);
      const number = Number(u0.searchParams.get('session'));
      const session = Q('select id,session_number,video_key from course_sessions where session_number=?', number);
      if (!session || !Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Video not found', '<h1>Video not found</h1>'));
      const progress = Q('select finished from member_course_progress where member_id=? and session_id=?', me.id, session.id);
      if (!progress || !progress.finished) return send(res, 403, page('Download unavailable', `<div class="state-card error-state"><span class="t">DOWNLOAD UNAVAILABLE</span><h1>Finish Session ${number} first</h1><p>You can download this video after completing the session.</p><a class="btn" href="/course?session=${number}">Back to session</a></div>`));
      const filePath = storage.localPath(session.video_key);
      if (storage.kind === 'supabase') return go(res, await storage.getDownloadUrl(session.video_key));
      if (!filePath) return send(res, 404, page('Video unavailable', '<h1>Video unavailable</h1><p>This video has not been uploaded yet.</p>'));
      const stat = fs.statSync(filePath);
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': stat.size, 'Content-Disposition': `attachment; filename="session-${number}.mp4"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
      return fs.createReadStream(filePath).pipe(res);
    }


    if (p === '/course' || p === '/course/finish') {
      if (!me) return go(res, '/login');
      if (me.role !== 'member') return go(res, '/admin');
      if (p === '/course/finish' && post) {
        const number = Number(form.session);
        const session = courseRepo.findByNumber(number);
        if (!session || !Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Session not found', '<div class="state-card error-state"><h1>Session not found</h1></div>'));
        if (number > 1) {
          const progress = Q('select count(*) n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=1 and cs.session_number=?', me.id, number - 1);
          if (!progress || progress.n < 1) return send(res, 403, page('Session locked', `<div class="state-card error-state"><h1>Session locked</h1><p>Finish Session ${number - 1} first.</p><a class="btn" href="/course">Back to course</a></div>`));
        }
        courseRepo.markFinished(me.id, session.id);
        log(me.id, 'course_session_finished', `session ${number}`);
        return go(res, `/course?session=${number}&finished=1`);
      }
      if (p === '/course' && u0.searchParams.has('session')) {
        const number = Number(u0.searchParams.get('session'));
        if (!Number.isInteger(number) || number < 1 || number > 22) return send(res, 404, page('Session not found', `<div class="state-card error-state"><span class="t">SESSION NOT FOUND</span><h1>This session is unavailable</h1><p>Choose a session from the course list.</p><a class="btn" href="/course">Back to course</a></div>`));
        const session = courseRepo.findByNumber(number);
        const isFinished = courseRepo.isFinished(me.id, session.id);
        const finishedBefore = Q('select count(*) n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=1 and cs.session_number=?', me.id, number - 1);
        if (number > 1 && finishedBefore.n < 1) return send(res, 403, page('Session locked', `${bar(me, '/course')}<div class="state-card course-locked-state"><span class="t">SESSION ${number} LOCKED</span><h1>Finish Session ${number - 1} first</h1><p>This session will open after you mark Session ${number - 1} as finished.</p><a class="btn" href="/course">Back to course</a></div>`));
        const videoReady = storage.exists(session.video_key);
        const videoPlayer = videoReady ? `<video class="course-video" controls preload="metadata" src="/course/video?session=${number}"></video>` : '<div class="video-placeholder"><span class="video-icon">▶</span><strong>Video player placeholder</strong><span>Add a demo video to the media directory to enable playback.</span></div>';
        const downloadAction = isFinished ? `<a class="btn pad" href="/course/download?session=${number}">Download video</a>` : '<button class="ghost" disabled>Finish to download</button>';
        const certificateAction = number === 22 && isFinished ? '<a class="btn certificate-action" href="/certificate">Download certificate</a>' : '';
        return send(res, 200, page(`Session ${number}`, `${bar(me, '/course')}<div class="session-detail"><a class="back-link" href="/course">← All sessions</a><div class="session-heading"><span class="t">SESSION ${number} OF 22</span><h1>${esc(session.title)}</h1><p>${isFinished ? 'You have finished this session. You can rewatch it anytime.' : 'Watch this session, then mark it finished when you are ready.'}</p></div>${videoPlayer}<div class="session-actions"><form method="post" action="/course/finish"><input type="hidden" name="session" value="${number}"><button ${isFinished ? 'disabled' : ''}>${isFinished ? 'Finished' : 'Mark as finished'}</button></form>${downloadAction}</div>${certificateAction}<p class="muted session-note">${isFinished ? 'Rewatching does not change your progress.' : `Finish Session ${number} to unlock Session ${number + 1 <= 22 ? number + 1 : number}.`}</p></div>`));
      }
      const courseRows = courseRepo.listForMember(me.id);
      const finishedCount = courseRows.filter(session => session.finished).length;
      const courseSessions = courseRows.map(session => {
        const number = session.session_number;
        const title = esc(session.title);
        const finished = Boolean(session.finished), available = finished || number === finishedCount + 1;
        const state = finished ? 'finished' : available ? 'available' : 'locked';
        return available ? `<a class="course-session course-${state}" href="/course?session=${number}"><div class="course-session-number">${number}</div><div class="course-session-info"><span class="t">SESSION ${number}</span><h2>${title}</h2><p>${finished ? 'Finished. Rewatch this session anytime.' : 'Ready to begin this session.'}</p></div><span class="course-state">${finished ? 'Finished' : 'Available'}</span></a>` : `<article class="course-session course-${state}"><div class="course-session-number">${number}</div><div class="course-session-info"><span class="t">SESSION ${number}</span><h2>${title}</h2><p>Finish Session ${number - 1} to unlock this session.</p></div><span class="course-state">Locked</span></article>`;
      }).join('');
      const nextNumber = Math.min(22, finishedCount + 1), progressPercent = Math.round((finishedCount / 22) * 100);
      const courseContent = `<section class="course-hero"><span class="t">A.C.T.S. ONLINE COURSE</span><h1>22-session course</h1><p>Complete each session in order. Finished sessions remain available for rewatching.</p><div class="course-progress-header"><strong>${finishedCount} of 22 sessions finished</strong><span>${progressPercent}%</span></div><div class="progress-track" role="progressbar" aria-label="Course progress" aria-valuenow="${finishedCount}" aria-valuemin="0" aria-valuemax="22"><span style="width:${progressPercent}%"></span></div></section><div class="course-next"><span class="t">NEXT SESSION</span><strong>Session ${nextNumber}</strong><span>${finishedCount === 22 ? 'You have completed the course.' : `Continue with Session ${nextNumber}.`}</span></div><section class="course-session-list"><div class="section-heading"><h2>All sessions</h2><span class="count-badge">22</span></div>${courseSessions}</section>`;
      const content = {
        '/course': courseContent,
      }[p];
      return send(res, 200, page(p.slice(1), `${bar(me, p)}${content}`));
    }

    if (p === '/admin/course/qr' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'main_admin') return deny(res);
      const number = Number(u0.searchParams.get('session'));
      const session = Q('select session_number,title from course_sessions where session_number=?', number);
      if (!session) return send(res, 404, page('Session not found', '<h1>Session not found</h1>'));
      const publicOrigin = process.env.PUBLIC_URL || `http://${req.headers.host}`;
      const sessionUrl = `${publicOrigin}/course?session=${number}`;
      const qrImage = await QRCode.toDataURL(sessionUrl, { errorCorrectionLevel: 'M', margin: 2, width: 320 });
      return send(res, 200, page('Course session QR code', `${bar(me)}<div class="item qr-card"><span class="t">COURSE SESSION ${number}</span><h1>${esc(session.title)}</h1><img class="qr" src="${qrImage}" alt="QR code for course session ${number}"><p class="muted">Members can scan this code to open the session. The server still checks login and course progression.</p></div><a class="btn" href="/admin">Back to overview</a>`));
    }

    if (p === '/admin/course/update' && post) {
      if (!me || me.role !== 'main_admin') return deny(res);
      const number = Number(form.session), title = (form.title || '').trim(), videoKey = (form.video_key || '').trim();
      const session = Q('select id,title,video_key from course_sessions where session_number=?', number);
      if (!session || !Number.isInteger(number) || number < 1 || number > 22 || !title || title.length > 160) return send(res, 400, page('Invalid course session', '<div class="state-card error-state"><h1>Invalid course session</h1><p>Provide a valid session and title.</p><a class="btn" href="/admin/course">Back to course editor</a></div>'));
      if (videoKey && !/^[a-zA-Z0-9._-]+$/.test(videoKey)) return send(res, 400, page('Invalid video filename', '<div class="state-card error-state"><h1>Invalid video filename</h1><p>Use only letters, numbers, dots, dashes, and underscores.</p><a class="btn" href="/admin/course">Back to course editor</a></div>'));
      if (videoKey && !storage.exists(videoKey)) return send(res, 400, page('Video not found', '<div class="state-card error-state"><h1>Video file not found</h1><p>Place the video inside the media directory before assigning it to a session.</p><a class="btn" href="/admin/course">Back to course editor</a></div>'));
      R('update course_sessions set title=?,video_key=?,updated_at=current_timestamp where id=?', title, videoKey || null, session.id);
      log(me.id, 'course_session_updated', `session ${number}; title changed: ${session.title !== title}; video changed: ${(session.video_key || '') !== videoKey}`);
      return go(res, '/admin/course?msg=saved');
    }

    if (p === '/admin/course' && !post) {
      if (!me) return go(res, '/login');
      if (me.role !== 'main_admin') return deny(res);
      const sessions = A('select session_number,title,video_key,updated_at from course_sessions order by session_number');
      const msg = u0.searchParams.get('msg') === 'saved' ? '<div class="toast" role="status" aria-live="polite">Course session saved.</div>' : '';
      const editorTabs = tabs('/admin/course', [['/admin', 'Overview'], ['/admin/course', 'Course content'], ['/admin/audit', 'Audit log']]);
      const rows = sessions.map(s => `<form class="course-editor-card" method="post" action="/admin/course/update"><input type="hidden" name="session" value="${s.session_number}"><div class="course-editor-number">${s.session_number}</div><div class="course-editor-fields"><span class="t">SESSION ${s.session_number}</span><label>Title<input name="title" value="${esc(s.title)}" required maxlength="160"></label><label>Video filename<input name="video_key" value="${esc(s.video_key || '')}" placeholder="session-${s.session_number}-demo.mp4" pattern="[A-Za-z0-9._-]+"><span class="label-help">Assign an uploaded local video filename.</span></label><span class="editor-status ${s.video_key ? 'is-ready' : ''}">${s.video_key ? 'Video assigned' : 'No video assigned'}</span><div class="row2 editor-actions"><button>Save session</button><a class="btn pad" href="/admin/course/qr?session=${s.session_number}">Generate QR</a><a class="btn pad" href="/course?session=${s.session_number}">Preview</a></div></div></form>`).join('');
      return send(res, 200, page('Course content', `${bar(me)}<h1>Course content</h1><p class="muted">Manage the 22 session titles and local video references. Every change is recorded in the audit log.</p>${editorTabs}${msg}<div class="course-editor-list">${rows}</div>`));
    }
  return false;
}

module.exports = { handleCourse };
