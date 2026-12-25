'use strict';

function createMemberRepository(db) {
  return {
    listGroups() {
      return db.all('select id,name from groups order by id');
    },

    findByEmail(email) {
      return db.get('select * from users where email=?', email);
    },

    findById(id) {
      return db.get('select * from users where id=?', id);
    },

    findGroup(id) {
      return db.get('select id,name from groups where id=?', id);
    },

    listApprovedMembers(groupId) {
      return db.all(
        "select id,name,email,status,joined_at from users where group_id=? and status='approved' and role='member' order by name",
        groupId
      );
    },

    listPendingMembers(groupId) {
      return db.all(
        "select id,name,email,requested_at from users where group_id=? and status='pending' and role='member' order by requested_at,id",
        groupId
      );
    },

    async setMemberDecision(id, groupId, status) {
      return db.run(
        "update users set status=?,joined_at=case when ?='approved' then current_timestamp else joined_at end where id=? and group_id=? and role='member' and status='pending'",
        status, status, id, groupId
      );
    },

    async removeMember(id, groupId) {
      return db.run(
        "update users set status='removed' where id=? and group_id=? and role='member' and status='approved'",
        id, groupId
      );
    },

    async promoteToGroupAdmin(id) {
      return db.run(
        "update users set role='group_admin' where id=? and role='member' and status='approved'",
        id
      );
    }
  };
}

module.exports = { createMemberRepository };
