import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config.js';

const databasePath = path.resolve(config.databaseFile);
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

export function initializeDatabase() {
  const schemaPath = new URL('../database/schema.sql', import.meta.url);
  db.exec(fs.readFileSync(schemaPath, 'utf8'));
}

export { databasePath };
