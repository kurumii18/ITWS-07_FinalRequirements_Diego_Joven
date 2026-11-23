import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db.js';
import { config } from '../config.js';

const router = Router();
const userResponse = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role });
const createToken = (user) => jwt.sign(userResponse(user), config.jwtSecret, { expiresIn: '7d' });

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password || password.length < 8) return res.status(422).json({ ok: false, message: 'Name, valid email, and an 8-character password are required.' });
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim().toLowerCase());
    if (existing) return res.status(409).json({ ok: false, message: 'An account with this email already exists.' });
    const passwordHash = await bcrypt.hash(password, 12);
    const result = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name.trim(), email.trim().toLowerCase(), passwordHash);
    const user = { id: Number(result.lastInsertRowid), name: name.trim(), email: email.trim().toLowerCase(), role: 'student' };
    return res.status(201).json({ ok: true, token: createToken(user), user });
  } catch (error) { next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = db.prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?').get(email?.trim().toLowerCase() || '');
    if (!user || !(await bcrypt.compare(password || '', user.password_hash))) return res.status(401).json({ ok: false, message: 'Email or password is incorrect.' });
    return res.json({ ok: true, token: createToken(user), user: userResponse(user) });
  } catch (error) { next(error); }
});

export default router;
