import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { ApiService, Report } from '../services/api.service';
@Component({ selector: 'app-reports', templateUrl: './reports.page.html', styleUrls: ['./reports.page.scss'], standalone: false })
export class ReportsPage {
  filter = 'All';
  reports: Report[] = [];
  loading = false;
  error = '';
  constructor(public api: ApiService, private router: Router, private alertController: AlertController) {}
  ionViewWillEnter() { this.loadReports(); }
  get isAdmin() { return this.api.user?.role === 'admin'; }
  async logout() { const alert = await this.alertController.create({ header: 'Log out of CampusFix?', message: 'You will need to sign in again to manage reports.', buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Log out', role: 'destructive', handler: () => { this.api.logout(); this.router.navigateByUrl('/login', { replaceUrl: true }); } }] }); await alert.present(); }
  async loadReports() { this.loading = true; this.error = ''; try { this.reports = await this.api.reports(); } catch (error) { this.error = error instanceof Error ? error.message : 'Could not load reports.'; } finally { this.loading = false; } }
  get visibleReports() { return this.filter === 'All' ? this.reports : this.reports.filter(r => r.status === this.filter); }
  iconFor(category: string) { return ({ furniture: 'chair-outline', plumbing: 'water-outline', electrical: 'bulb-outline', equipment: 'tv-outline' } as Record<string, string>)[category] || 'construct-outline'; }
}
