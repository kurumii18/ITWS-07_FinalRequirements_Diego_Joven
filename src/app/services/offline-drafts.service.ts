import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';

export type OfflineDraftPhoto = { filename: string; preview: string; localPath?: string };
export type OfflineReportDraft = {
  id?: number;
  ownerEmail: string;
  title: string;
  description: string;
  category: string;
  locationName: string;
  latitude?: number;
  longitude?: number;
  photos: OfflineDraftPhoto[];
  updatedAt: string;
};

@Injectable({ providedIn: 'root' })
export class OfflineDraftsService {
  private readonly databaseName = 'campusfix_offline_drafts';
  private readonly storageKey = 'campusfix.offline-drafts';
  private readonly native = Capacitor.isNativePlatform();
  private readonly sqlite = new SQLiteConnection(CapacitorSQLite);
  private readonly memoryDrafts = new Map<string, OfflineReportDraft[]>();
  private db?: SQLiteDBConnection;
  private ready?: Promise<void>;
  private fallback = !this.native;

  async list(ownerEmail: string): Promise<OfflineReportDraft[]> {
    const remembered = this.memoryDrafts.get(ownerEmail);
    if (remembered) return [...remembered];
    const local = this.localDrafts(ownerEmail);
    try {
      await this.initialize();
      if (this.fallback) return this.remember(ownerEmail, local);
      const result = await this.db!.query('SELECT * FROM report_drafts WHERE owner_email = ? ORDER BY updated_at DESC', [ownerEmail]);
      return this.remember(ownerEmail, this.mergeDrafts((result.values || []).map((row) => this.fromRow(row)), local));
    } catch { this.fallback = true; return this.remember(ownerEmail, local); }
  }

  async get(id: number, ownerEmail: string): Promise<OfflineReportDraft | undefined> {
    const remembered = this.memoryDrafts.get(ownerEmail)?.find((draft) => draft.id === id);
    if (remembered) return remembered;
    const local = this.webDrafts().find((draft) => draft.id === id && draft.ownerEmail === ownerEmail);
    if (local) return local;
    try {
      await this.initialize();
      if (this.fallback) return undefined;
      const result = await this.db!.query('SELECT * FROM report_drafts WHERE id = ? AND owner_email = ?', [id, ownerEmail]);
      return result.values?.[0] ? this.fromRow(result.values[0]) : undefined;
    } catch { this.fallback = true; return undefined; }
  }

  async save(draft: OfflineReportDraft): Promise<number> {
    const complete = { ...draft, updatedAt: new Date().toISOString() };
    try {
      await this.initialize();
      if (this.fallback) return this.saveLocal(complete);
      const values = [complete.ownerEmail, complete.title, complete.description, complete.category, complete.locationName || null, complete.latitude ?? null, complete.longitude ?? null, JSON.stringify(complete.photos), complete.updatedAt];
      if (complete.id) {
        await this.db!.run('UPDATE report_drafts SET owner_email = ?, title = ?, description = ?, category = ?, location_name = ?, latitude = ?, longitude = ?, photos_json = ?, updated_at = ? WHERE id = ?', [...values, complete.id]);
        this.saveLocal(complete);
        this.rememberDraft(complete);
        return complete.id;
      }
      const result = await this.db!.run('INSERT INTO report_drafts (owner_email, title, description, category, location_name, latitude, longitude, photos_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', values);
      const id = result.changes?.lastId;
      if (!id) throw new Error('SQLite did not return a draft ID.');
      complete.id = id;
      this.saveLocal(complete);
      this.rememberDraft(complete);
      return id;
    } catch {
      this.fallback = true;
      const id = this.saveLocal(complete);
      this.rememberDraft({ ...complete, id });
      return id;
    }
  }

  async remove(id: number, ownerEmail: string) {
    localStorage.setItem(this.storageKey, JSON.stringify(this.webDrafts().filter((draft) => !(draft.id === id && draft.ownerEmail === ownerEmail))));
    const remembered = this.memoryDrafts.get(ownerEmail);
    if (remembered) this.memoryDrafts.set(ownerEmail, remembered.filter((draft) => draft.id !== id));
    try {
      await this.initialize();
      if (!this.fallback) { await this.db!.run('DELETE FROM report_drafts WHERE id = ? AND owner_email = ?', [id, ownerEmail]); return; }
    } catch { this.fallback = true; }
  }

  private async initialize() {
    if (!this.ready) this.ready = this.openDatabase().catch(() => { this.fallback = true; });
    await this.ready;
  }

  private async openDatabase() {
    if (!this.native) { this.fallback = true; return; }
    const connection = await this.sqlite.isConnection(this.databaseName, false);
    this.db = connection.result ? await this.sqlite.retrieveConnection(this.databaseName, false) : await this.sqlite.createConnection(this.databaseName, false, 'no-encryption', 1, false);
    await this.db.open();
    await this.db.execute(`CREATE TABLE IF NOT EXISTS report_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_email TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      location_name TEXT,
      latitude REAL,
      longitude REAL,
      photos_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );`);
  }

  private webDrafts(): OfflineReportDraft[] {
    try { return JSON.parse(localStorage.getItem(this.storageKey) || '[]') as OfflineReportDraft[]; } catch { return []; }
  }

  private localDrafts(ownerEmail: string) { return this.webDrafts().filter((draft) => draft.ownerEmail === ownerEmail).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); }

  private saveLocal(draft: OfflineReportDraft) {
    const drafts = this.webDrafts();
    if (draft.id) {
      const index = drafts.findIndex((item) => item.id === draft.id && item.ownerEmail === draft.ownerEmail);
      if (index >= 0) drafts[index] = draft;
    } else draft.id = Date.now();
    if (!drafts.some((item) => item.id === draft.id && item.ownerEmail === draft.ownerEmail)) drafts.push(draft);
    localStorage.setItem(this.storageKey, JSON.stringify(drafts));
    return draft.id!;
  }

  private mergeDrafts(nativeDrafts: OfflineReportDraft[], localDrafts: OfflineReportDraft[]) {
    const merged = new Map<string, OfflineReportDraft>();
    for (const draft of nativeDrafts) merged.set(`${draft.ownerEmail}:${draft.id}`, draft);
    for (const draft of localDrafts) merged.set(`${draft.ownerEmail}:${draft.id}`, draft);
    return [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  private remember(ownerEmail: string, drafts: OfflineReportDraft[]) {
    const ordered = [...drafts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    this.memoryDrafts.set(ownerEmail, ordered);
    return [...ordered];
  }

  private rememberDraft(draft: OfflineReportDraft) {
    const drafts = this.memoryDrafts.get(draft.ownerEmail) || [];
    const withoutCurrent = drafts.filter((item) => item.id !== draft.id);
    this.remember(draft.ownerEmail, [draft, ...withoutCurrent]);
  }

  private fromRow(row: Record<string, unknown>): OfflineReportDraft {
    let photos: OfflineDraftPhoto[] = [];
    try { photos = JSON.parse(String(row['photos_json'] || '[]')) as OfflineDraftPhoto[]; } catch { photos = []; }
    return { id: Number(row['id']), ownerEmail: String(row['owner_email']), title: String(row['title'] || ''), description: String(row['description'] || ''), category: String(row['category'] || ''), locationName: String(row['location_name'] || ''), latitude: row['latitude'] === null ? undefined : Number(row['latitude']), longitude: row['longitude'] === null ? undefined : Number(row['longitude']), photos, updatedAt: String(row['updated_at']) };
  }
}
