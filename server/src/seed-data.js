import bcrypt from 'bcryptjs';
import { db } from './db.js';

const accounts = [
  { name: 'Diego Joven', email: 'student@campusfix.com', password: 'Student123!', role: 'student' },
  { name: 'Campus Administrator', email: 'admin@campusfix.com', password: 'Admin123!', role: 'admin' },
];

const sampleReports = [
  { status: 'Pending', title: 'Loose classroom chair', description: 'A chair in Room 204 needs repair.', category: 'furniture' },
  { status: 'In Progress', title: 'Hallway light flickering', description: 'Maintenance has been notified about the light near the library.', category: 'electrical' },
  { status: 'Resolved', title: 'Leaking washroom faucet', description: 'The faucet repair was completed.', category: 'plumbing' },
];

export async function seedDatabase() {
  const migrateEmail = db.prepare('UPDATE users SET email = ? WHERE email = ?');
  migrateEmail.run('student@campusfix.com', 'student@campusfix.test');
  migrateEmail.run('admin@campusfix.com', 'admin@campusfix.test');
  const hashes = await Promise.all(accounts.map((account) => bcrypt.hash(account.password, 12)));
  const upsertUser = db.prepare(`INSERT INTO users (name, email, password_hash, role)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash, role = excluded.role`);
  accounts.forEach((account, index) => upsertUser.run(account.name, account.email, hashes[index], account.role));

  const student = db.prepare('SELECT id FROM users WHERE email = ?').get('student@campusfix.com');
  const hasStatus = db.prepare('SELECT id FROM reports WHERE status = ? LIMIT 1');
  const insertReport = db.prepare('INSERT INTO reports (user_id, title, description, category, status) VALUES (?, ?, ?, ?, ?)');
  for (const sample of sampleReports) {
    if (!hasStatus.get(sample.status)) insertReport.run(student.id, sample.title, sample.description, sample.category, sample.status);
  }
}
