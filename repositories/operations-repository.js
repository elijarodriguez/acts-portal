'use strict';

function createOperationsRepository(db) {
  return {
    listNews(groupId, kind) {
      return db.all(
        'select * from news where group_id=? and kind=? order by case when kind=\'announcement\' then id end desc, event_date desc, event_time desc',
        groupId, kind
      );
    },

    findNews(id, groupId) {
      return db.get('select * from news where id=? and group_id=?', id, groupId);
    },

    async createNews(groupId, kind, values, createdBy) {
      return db.run(
        'insert into news(group_id,kind,title,body,place,event_date,event_time,created_by) values(?,?,?,?,?,?,?,?)',
        groupId, kind, values.title, values.body, values.place, values.date, values.time, createdBy
      );
    },

    async updateNews(id, groupId, values) {
      return db.run(
        'update news set title=?,body=?,place=?,event_date=?,event_time=?,updated_at=current_timestamp where id=? and group_id=?',
        values.title, values.body, values.place, values.date, values.time, id, groupId
      );
    },

    async deleteNews(id, groupId) {
      return db.run('delete from news where id=? and group_id=?', id, groupId);
    },

    listServices(groupId) {
      return db.all(
        'select id,name,service_date,service_time,venue,status from services where group_id=? order by service_date desc,service_time desc',
        groupId
      );
    },

    findService(id, groupId) {
      return db.get('select id,name,service_date,service_time,venue,status,group_id from services where id=? and group_id=?', id, groupId);
    },

    async createService(groupId, values, createdBy) {
      return db.run(
        'insert into services(group_id,name,service_date,service_time,venue,created_by) values(?,?,?,?,?,?)',
        groupId, values.name, values.date, values.time || null, values.venue || null, createdBy
      );
    },

    listAttendance(serviceId, groupId) {
      return db.all(
        "select u.id,u.name,u.email,coalesce(a.status,'not yet') attendance_status,a.checked_in_at from users u left join attendance a on a.member_id=u.id and a.service_id=? where u.group_id=? and u.role='member' and u.status='approved' order by u.name",
        serviceId, groupId
      );
    },

    findAttendance(serviceId, memberId) {
      return db.get('select id,status from attendance where service_id=? and member_id=?', serviceId, memberId);
    },

    async saveManualAttendance(serviceId, memberId, status, changedBy, existingId) {
      if (existingId) {
        return db.run("update attendance set status=?,source='manual',manual_reason=null,changed_by=?,updated_at=current_timestamp where id=?", status, changedBy, existingId);
      }
      return db.run("insert into attendance(service_id,member_id,status,source,changed_by) values(?,?,?,'manual',?)", serviceId, memberId, status, changedBy);
    },

    findActiveQr(serviceId, groupId, tokenHash, now) {
      return db.get(
        'select s.id,s.name,s.service_date,s.service_time,s.venue from services s join qr_tokens q on q.service_id=s.id where s.id=? and s.group_id=? and q.token_hash=? and q.revoked_at is null and q.expires_at>?',
        serviceId, groupId, tokenHash, now
      );
    },

    async revokeQr(serviceId, now) {
      return db.run('update qr_tokens set revoked_at=? where service_id=? and revoked_at is null and expires_at>?', now, serviceId, now);
    },

    async createQr(serviceId, tokenHash, createdAt, expiresAt) {
      return db.run('insert into qr_tokens(service_id,token_hash,created_at,expires_at) values(?,?,?,?)', serviceId, tokenHash, createdAt, expiresAt);
    }
  };
}

module.exports = { createOperationsRepository };
