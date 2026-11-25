import { Router } from 'express';
import path from 'node:path';
import { db } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = Router();
const validCategories = new Set(['furniture', 'electrical', 'plumbing', 'equipment', 'other']);
const validStatuses = new Set(['Pending', 'In Progress', 'Resolved', 'Rejected']);

function parseReport(body) {
  const title = body.title?.trim();
  const description = body.description?.trim();
  const category = body.category?.toLowerCase();
  if (!title || !description || !validCategories.has(category)) return { error: 'Title, description, and a valid category are required.' };
  return {
    title,
    description,
    category,
    locationName: body.location_name?.trim() || null,
    latitude: body.latitude === '' || body.latitude === undefined ? null : Number(body.latitude),
    longitude: body.longitude === '' || body.longitude === undefined ? null : Number(body.longitude),
    clientId: body.client_id || null,
  };
}

function getReport(id, user) {
  const where = user.role === 'admin' ? 'r.id = ?' : 'r.id = ? AND r.user_id = ?';
  const params = user.role === 'admin' ? [id] : [id, user.id];
  const report = db.prepare(`SELECT r.*, u.name AS reporter_name, u.email AS reporter_email
    FROM reports r JOIN users u ON u.id = r.user_id WHERE ${where}`).get(...params);
  if (!report) return null;
  const photos = db.prepare('SELECT id, file_path, original_name, mime_type, created_at FROM report_photos WHERE report_id = ? ORDER BY id').all(id);
  return { ...report, photos };
}

router.use(requireAuth);

router.get('/', (req, res, next) => {
  try {
    const params = [];
    const conditions = [];
    if (req.user.role !== 'admin') { conditions.push('r.user_id = ?'); params.push(req.user.id); }
    if (req.query.client_id?.trim()) { conditions.push('r.client_id = ?'); params.push(req.query.client_id.trim()); }
    if (req.query.status && validStatuses.has(req.query.status)) { conditions.push('r.status = ?'); params.push(req.query.status); }
    if (req.query.search?.trim()) { conditions.push('(r.title LIKE ? OR r.category LIKE ?)'); params.push(`%${req.query.search.trim()}%`, `%${req.query.search.trim()}%`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const reports = db.prepare(`SELECT r.*, u.name AS reporter_name
      FROM reports r JOIN users u ON u.id = r.user_id ${where} ORDER BY r.created_at DESC`).all(...params);
    return res.json({ ok: true, reports });
  } catch (error) { next(error); }
});

router.post('/', upload.array('photos', 5), (req, res, next) => {
  try {
    const report = parseReport(req.body);
    if (report.error) return res.status(422).json({ ok: false, message: report.error });
    const existing = report.clientId ? db.prepare('SELECT id FROM reports WHERE client_id = ? AND user_id = ?').get(report.clientId, req.user.id) : null;
    if (existing) return res.status(200).json({ ok: true, report: getReport(existing.id, req.user), duplicate: true });
    const createReport = db.transaction(() => {
      const result = db.prepare(`INSERT INTO reports (user_id, client_id, title, description, category, location_name, latitude, longitude)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(req.user.id, report.clientId, report.title, report.description, report.category, report.locationName, report.latitude, report.longitude);
      const reportId = Number(result.lastInsertRowid);
      const insertPhoto = db.prepare('INSERT INTO report_photos (report_id, file_path, original_name, mime_type) VALUES (?, ?, ?, ?)');
      for (const file of req.files || []) insertPhoto.run(reportId, `/uploads/${path.basename(file.path)}`, file.originalname, file.mimetype);
      return reportId;
    });
    const reportId = createReport();
    return res.status(201).json({ ok: true, report: getReport(reportId, req.user) });
  } catch (error) { next(error); }
});

router.get('/:id', (req, res, next) => {
  try { const report = getReport(req.params.id, req.user); return report ? res.json({ ok: true, report }) : res.status(404).json({ ok: false, message: 'Report not found.' }); } catch (error) { next(error); }
});

router.put('/:id', (req, res, next) => {
  try {
    const current = getReport(req.params.id, req.user);
    if (!current) return res.status(404).json({ ok: false, message: 'Report not found.' });
    if (req.user.role !== 'admin' && current.status !== 'Pending') return res.status(409).json({ ok: false, message: 'Only pending reports can be edited.' });
    const report = parseReport(req.body);
    if (report.error) return res.status(422).json({ ok: false, message: report.error });
    db.prepare('UPDATE reports SET title = ?, description = ?, category = ?, location_name = ?, latitude = ?, longitude = ? WHERE id = ?')
      .run(report.title, report.description, report.category, report.locationName, report.latitude, report.longitude, req.params.id);
    return res.json({ ok: true, report: getReport(req.params.id, req.user) });
  } catch (error) { next(error); }
});

router.delete('/:id', (req, res, next) => {
  try {
    const current = getReport(req.params.id, req.user);
    if (!current) return res.status(404).json({ ok: false, message: 'Report not found.' });
    if (req.user.role !== 'admin' && current.status !== 'Pending') return res.status(409).json({ ok: false, message: 'Only pending reports can be deleted.' });
    db.prepare('DELETE FROM reports WHERE id = ?').run(req.params.id);
    return res.json({ ok: true });
  } catch (error) { next(error); }
});

router.patch('/:id/status', requireRole('admin'), (req, res, next) => {
  try {
    if (!validStatuses.has(req.body.status)) return res.status(422).json({ ok: false, message: 'Invalid report status.' });
    const result = db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(req.body.status, req.params.id);
    if (!result.changes) return res.status(404).json({ ok: false, message: 'Report not found.' });
    return res.json({ ok: true, report: getReport(req.params.id, req.user) });
  } catch (error) { next(error); }
});

router.post('/:id/photos', upload.array('photos', 5), (req, res, next) => {
  try {
    const current = getReport(req.params.id, req.user);
    if (!current) return res.status(404).json({ ok: false, message: 'Report not found.' });
    if (req.user.role !== 'admin' && current.status !== 'Pending') return res.status(409).json({ ok: false, message: 'Only pending reports can receive new photos.' });
    const insertPhoto = db.prepare('INSERT INTO report_photos (report_id, file_path, original_name, mime_type) VALUES (?, ?, ?, ?)');
    for (const file of req.files || []) insertPhoto.run(req.params.id, `/uploads/${path.basename(file.path)}`, file.originalname, file.mimetype);
    return res.status(201).json({ ok: true, report: getReport(req.params.id, req.user) });
  } catch (error) { next(error); }
});

export default router;
