import { db, initializeDatabase } from './db.js';
import { seedDatabase } from './seed-data.js';

try {
  initializeDatabase();
  await seedDatabase();
  console.log('SQLite seed complete. Student: student@campusfix.test / Student123!  Admin: admin@campusfix.test / Admin123!');
} finally {
  db.close();
}
