'use strict';

function createCourseRepository(db) {
  const get = (sql, ...params) => db.prepare(sql).get(...params);
  const all = (sql, ...params) => db.prepare(sql).all(...params);
  const run = (sql, ...params) => db.prepare(sql).run(...params);

  return {
    listForMember(memberId) {
      return all('select cs.id,cs.session_number,cs.title,cs.video_key,coalesce(mcp.finished,0) finished from course_sessions cs left join member_course_progress mcp on mcp.session_id=cs.id and mcp.member_id=? order by cs.session_number', memberId);
    },
    findByNumber(sessionNumber) {
      return get('select id,session_number,title,video_key from course_sessions where session_number=?', sessionNumber);
    },
    finishedCountBefore(memberId, sessionNumber) {
      return get('select count(*) n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=1 and cs.session_number<?', memberId, sessionNumber).n;
    },
    async isFinished(memberId, sessionId) {
      const row = await get('select finished from member_course_progress where member_id=? and session_id=?', memberId, sessionId);
      return Boolean(row && row.finished);
    },
    markFinished(memberId, sessionId) {
      return run('insert into member_course_progress(member_id,session_id,finished,finished_at) values(?,?,1,current_timestamp) on conflict(member_id,session_id) do update set finished=1,finished_at=coalesce(member_course_progress.finished_at,current_timestamp)', memberId, sessionId);
    },
    updateContent(sessionId, title, videoKey) {
      return run('update course_sessions set title=?,video_key=?,updated_at=current_timestamp where id=?', title, videoKey || null, sessionId);
    },
    listAll() {
      return all('select session_number,title,video_key,updated_at from course_sessions order by session_number');
    }
  };
}

module.exports = { createCourseRepository };
