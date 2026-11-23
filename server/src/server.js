import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { config } from './config.js';
import { db, initializeDatabase } from './db.js';
import { seedDatabase } from './seed-data.js';
import authRoutes from './routes/auth.js';
import reportRoutes from './routes/reports.js';
import { uploadDirectory } from './middleware/upload.js';

const app = express();
const releaseDirectory = path.resolve('../android/app/build/outputs/apk/debug');
app.use(cors({ origin: config.clientOrigin.split(',').map((origin) => origin.trim()), credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadDirectory));
app.use('/releases', express.static(releaseDirectory));

app.get('/api/health', async (_req, res, next) => {
  try { db.prepare('SELECT 1').get(); res.json({ ok: true, service: 'CampusFix API', database: 'sqlite' }); } catch (error) { next(error); }
});

app.get('/api/app-update', (_req, res) => {
  const { versionCode, versionName, apkUrl } = config.update;
  return res.json({ ok: true, version_code: versionCode, version_name: versionName, apk_url: apkUrl || null });
});

app.use('/api/auth', authRoutes);
app.use('/api/reports', reportRoutes);
app.use((error, _req, res, _next) => {
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ ok: false, message: 'Images must be 5 MB or smaller.' });
  console.error(error);
  return res.status(500).json({ ok: false, message: 'An unexpected server error occurred.' });
});

try {
  initializeDatabase();
  await seedDatabase();
  db.prepare('SELECT 1').get();
  app.listen(config.port, () => console.log(`CampusFix API running on http://localhost:${config.port}`));
} catch (error) {
  console.error('Could not initialize the SQLite database.', error.message);
  process.exit(1);
}
