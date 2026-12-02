import { Component, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../services/api.service';
import { AlertController } from '@ionic/angular';
import { OfflineDraftsService } from '../services/offline-drafts.service';
import { UploadQueueService } from '../services/upload-queue.service';

@Component({ selector: 'app-profile', templateUrl: './profile.page.html', styleUrls: ['./profile.page.scss'], standalone: false })
export class ProfilePage {
  reportsMade = 0;
  resolvedReports = 0;
  pendingSyncCount = 0;
  pendingReports = 0;

  constructor(private router: Router, public api: ApiService, private alertController: AlertController, private drafts: OfflineDraftsService, private uploads: UploadQueueService, private zone: NgZone) {}

  get initials() {
    return (this.api.user?.name || 'Student').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  }

  get isAdmin() { return this.api.user?.role === 'admin'; }

  ionViewWillEnter() { void this.loadProfile(); }

  openDrafts() { return this.router.navigateByUrl(`/drafts?refresh=${Date.now()}`); }

  async loadProfile() {
    const ownerEmail = this.api.user?.email;
    if (!ownerEmail) { await this.router.navigateByUrl('/login'); return; }
    try {
      const [reports, drafts] = await Promise.all([this.api.reports(), this.drafts.list(ownerEmail)]);
      this.reportsMade = reports.length;
      this.resolvedReports = reports.filter((report) => report.status === 'Resolved').length;
      this.pendingReports = reports.filter((report) => report.status === 'Pending').length;
      this.pendingSyncCount = this.isAdmin ? 0 : drafts.length + this.uploads.list(ownerEmail).length;
    } catch {
      try { this.pendingSyncCount = (await this.drafts.list(ownerEmail)).length + this.uploads.list(ownerEmail).length; } catch { this.pendingSyncCount = 0; }
    }
  }

  async logout() {
    const alert = await this.alertController.create({
      header: 'Log out of CampusFix?',
      message: 'You will need to sign in again to access your reports.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Log out', role: 'destructive', handler: () => this.zone.run(() => { this.api.logout(); void this.router.navigateByUrl('/login', { replaceUrl: true }); }) },
      ],
    });
    await alert.present();
  }
}
