import db from '../config/db.js';

export const UserModel = {
  findByEmail(email) {
    return db
      .prepare('SELECT id, name, email, password, role, created_at FROM users WHERE LOWER(email) = LOWER(?)')
      .get(email);
  },

  findById(id) {
    return db
      .prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?')
      .get(id);
  },

  countAdmins() {
    const row = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'").get();
    return row ? row.count : 0;
  },

  create({ name, email, password, role = 'user' }) {
    const stmt = db.prepare(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
    );
    const result = stmt.run(name, email.toLowerCase(), password, role);
    return this.findById(result.lastInsertRowid);
  },

  promoteToAdmin(userId) {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(userId);
    return this.findById(userId);
  },
};
