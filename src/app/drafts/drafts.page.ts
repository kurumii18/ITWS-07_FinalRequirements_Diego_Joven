import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { ApiService } from '../services/api.service';
import { OfflineDraftsService, OfflineReportDraft } from '../services/offline-drafts.service';
import { PendingPhotoUpload, UploadQueueService } from '../services/upload-queue.service';

@Component({ selector: 'app-drafts', templateUrl: './drafts.page.html', styleUrls: ['./drafts.page.scss'], standalone: false })
export class DraftsPage {
  drafts: OfflineReportDraft[] = [];
  loading = false;
  syncing = false;
  syncingUploads = false;
  uploads: PendingPhotoUpload[] = [];

  constructor(private router: Router, private alertController: AlertController, private toastController: ToastController, private api: ApiService, private offlineDrafts: OfflineDraftsService, private uploadQueue: UploadQueueService, private zone: NgZone, private changeDetector: ChangeDetectorRef) {}

  ionViewWillEnter() { void this.loadDrafts(); }

  async loadDrafts() {
    const ownerEmail = this.api.user?.email;
    if (!ownerEmail) { await this.router.navigateByUrl('/login'); return; }
    this.updateView(() => { this.loading = true; });
    try {
      const drafts = await this.offlineDrafts.list(ownerEmail);
      const uploads = this.uploadQueue.list(ownerEmail);
      this.updateView(() => { this.drafts = drafts; this.uploads = uploads; });
    }
    catch { await this.showToast('Could not load offline drafts.', 'danger'); }
    finally { this.updateView(() => { this.loading = false; }); }
  }

  resume(draft: OfflineReportDraft) { return this.router.navigate(['/reports/new'], { queryParams: { draft: draft.id } }); }

  async delete(draft: OfflineReportDraft) {
    const alert = await this.alertController.create({ header: 'Delete draft?', message: 'This draft and its saved evidence previews will be removed from this phone.', buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Delete', role: 'destructive', handler: async () => { await this.offlineDrafts.remove(draft.id!, this.api.user?.email || ''); await this.loadDrafts(); await this.showToast('Draft deleted.', 'success'); } }] });
    await alert.present();
  }

  async syncDrafts() {
    const ownerEmail = this.api.user?.email;
    if (!ownerEmail || !this.drafts.length) return;
    this.syncing = true;
    let synced = 0;
    let blocked = 0;
    let errorMessage = '';
    try {
      for (const draft of [...this.drafts]) {
        if (!draft.title.trim() || !draft.description.trim() || !draft.category.trim()) { blocked++; continue; }
        try {
          const report = await this.api.createReport({ title: draft.title, description: draft.description, category: draft.category.toLowerCase(), location_name: draft.locationName || undefined, latitude: draft.latitude, longitude: draft.longitude, client_id: crypto.randomUUID() });
          this.uploadQueue.enqueue(report.id, ownerEmail, draft.photos);
          await this.offlineDrafts.remove(draft.id!, ownerEmail);
          synced++;
        } catch (error) {
          errorMessage = error instanceof Error ? error.message : 'Could not reach the CampusFix server.';
          break;
        }
      }
      await this.loadDrafts();
      if (synced) await this.showToast(`${synced} draft${synced === 1 ? '' : 's'} synced.${blocked ? ` ${blocked} incomplete draft${blocked === 1 ? '' : 's'} kept.` : ''}`, 'success');
      else if (blocked) await this.showToast('Complete the title, category, and description before syncing a draft.', 'danger');
      else await this.showToast(errorMessage || 'No drafts were synced.', 'danger');
    } finally { this.syncing = false; }
  }

  async syncUploads() {
    const ownerEmail = this.api.user?.email;
    if (!ownerEmail || !this.uploads.length) return;
    this.syncingUploads = true;
    try {
      const result = await this.uploadQueue.sync(ownerEmail);
      await this.loadDrafts();
      if (result.failed) await this.showToast(`${result.uploaded} uploaded. ${result.failed} evidence upload${result.failed === 1 ? '' : 's'} still queued.`, 'danger');
      else await this.showToast(`${result.uploaded} evidence upload${result.uploaded === 1 ? '' : 's'} completed.`, 'success');
    } finally { this.syncingUploads = false; }
  }

  private async showToast(message: string, color: 'success' | 'danger') { const toast = await this.toastController.create({ message, color, duration: 1800, position: 'bottom' }); await toast.present(); }

  private updateView(update: () => void) {
    this.zone.run(() => { update(); this.changeDetector.detectChanges(); });
  }
}
