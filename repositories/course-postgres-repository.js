'use strict';

function createCoursePostgresRepository(db) {
  return {
    listForMember(memberId) {
      return db.all(
        'select cs.id,cs.session_number,cs.title,cs.video_key,coalesce(mcp.finished,false) as finished from course_sessions cs left join member_course_progress mcp on mcp.session_id=cs.id and mcp.member_id=? order by cs.session_number',
        memberId
      );
    },

    findByNumber(sessionNumber) {
      return db.get('select id,session_number,title,video_key from course_sessions where session_number=?', sessionNumber);
    },

    finishedCountBefore(memberId, sessionNumber) {
      return db.get(
        'select count(*)::int as n from member_course_progress mcp join course_sessions cs on cs.id=mcp.session_id where mcp.member_id=? and mcp.finished=true and cs.session_number<?',
        memberId, sessionNumber
      );
    },

    isFinished(memberId, sessionId) {
      return db.get('select finished from member_course_progress where member_id=? and session_id=?', memberId, sessionId);
    },

    markFinished(memberId, sessionId) {
      return db.run(
        'insert into member_course_progress(member_id,session_id,finished,finished_at) values(?,?,true,current_timestamp) on conflict(member_id,session_id) do update set finished=true,finished_at=coalesce(member_course_progress.finished_at,current_timestamp)',
        memberId, sessionId
      );
    },

    listAll() {
      return db.all('select session_number,title,video_key,updated_at from course_sessions order by session_number');
    },

    updateContent(sessionId, title, videoKey) {
      return db.run('update course_sessions set title=?,video_key=?,updated_at=current_timestamp where id=?', title, videoKey || null, sessionId);
    }
  };
}

function createAuditRepository(db) {
  return {
    append(userId, action, detail = '') {
      return db.run('insert into audit(user_id,action,detail) values(?,?,?)', userId ?? null, action, detail);
    },
    list(limit = 100) {
      return db.all('select a.at,a.action,a.detail,u.name actor from audit a left join users u on u.id=a.user_id order by a.id desc limit ?', limit);
    }
  };
}

module.exports = { createCoursePostgresRepository, createAuditRepository };
