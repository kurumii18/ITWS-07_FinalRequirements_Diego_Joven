import { Injectable } from '@angular/core';
import { ApiService, ReportPhotoUpload } from './api.service';
import { OfflineDraftPhoto } from './offline-drafts.service';

export type PendingPhotoUpload = {
  id: string;
  reportId: number;
  ownerEmail: string;
  photos: OfflineDraftPhoto[];
  createdAt: string;
  lastError?: string;
};

export type UploadSyncResult = { uploaded: number; failed: number };

@Injectable({ providedIn: 'root' })
export class UploadQueueService {
  private readonly storageKey = 'campusfix.pending-photo-uploads';
  private syncing = false;

  constructor(private api: ApiService) {}

  list(ownerEmail: string) { return this.items().filter((item) => item.ownerEmail === ownerEmail); }

  enqueue(reportId: number, ownerEmail: string, photos: OfflineDraftPhoto[]) {
    if (!photos.length) return;
    const items = this.items();
    items.push({ id: crypto.randomUUID(), reportId, ownerEmail, photos, createdAt: new Date().toISOString() });
    this.write(items);
  }

  async sync(ownerEmail: string): Promise<UploadSyncResult> {
    if (this.syncing) return { uploaded: 0, failed: this.list(ownerEmail).length };
    this.syncing = true;
    let uploaded = 0;
    let failed = 0;
    try {
      let items = this.items();
      for (const item of items.filter((entry) => entry.ownerEmail === ownerEmail)) {
        try {
          const photos: ReportPhotoUpload[] = item.photos.map((photo) => ({ filename: photo.filename, blob: this.dataUrlToBlob(photo.preview) }));
          await this.api.addPhotos(item.reportId, photos);
          items = items.filter((entry) => entry.id !== item.id);
          this.write(items);
          uploaded++;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Photo upload failed.';
          items = items.map((entry) => entry.id === item.id ? { ...entry, lastError: message } : entry);
          this.write(items);
          failed++;
        }
      }
      return { uploaded, failed };
    } finally { this.syncing = false; }
  }

  private items(): PendingPhotoUpload[] {
    try { return JSON.parse(localStorage.getItem(this.storageKey) || '[]') as PendingPhotoUpload[]; } catch { return []; }
  }

  private write(items: PendingPhotoUpload[]) { localStorage.setItem(this.storageKey, JSON.stringify(items)); }

  private dataUrlToBlob(dataUrl: string) {
    const [metadata, base64] = dataUrl.split(',');
    const bytes = atob(base64 || '');
    const values = new Uint8Array(bytes.length);
    for (let index = 0; index < bytes.length; index++) values[index] = bytes.charCodeAt(index);
    return new Blob([values], { type: metadata.match(/data:(.*?);/)?.[1] || 'image/jpeg' });
  }
}
