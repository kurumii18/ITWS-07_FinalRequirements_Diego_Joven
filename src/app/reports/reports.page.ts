import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular';
import { ApiService, Report } from '../services/api.service';
@Component({ selector: 'app-reports', templateUrl: './reports.page.html', styleUrls: ['./reports.page.scss'], standalone: false })
export class ReportsPage implements OnInit {
  filter = 'All';
  reports: Report[] = [];
  loading = false;
  error = '';
  page = 1;
  readonly pageSize = 5;
  constructor(public api: ApiService, private router: Router, private alertController: AlertController, private zone: NgZone, private changeDetector: ChangeDetectorRef) {}
  // This portal uses Angular router-outlet, so use Angular's lifecycle hook
  // to load the live staff queue as soon as the route is opened.
  ngOnInit() { void this.loadReports(this.isAdmin); }
  get isAdmin() { return this.api.user?.role === 'admin'; }
  async logout() { const alert = await this.alertController.create({ header: 'Log out of CampusFix?', message: 'You will need to sign in again to manage reports.', buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Log out', role: 'destructive', handler: () => { this.api.logout(); this.router.navigateByUrl('/login', { replaceUrl: true }); } }] }); await alert.present(); }
  async loadReports(forceRefresh = false) { this.updateView(() => { this.loading = true; this.error = ''; }); try { const reports = await this.api.reports(forceRefresh); this.updateView(() => { this.reports = reports; this.page = 1; }); } catch (error) { this.updateView(() => { this.error = error instanceof Error ? error.message : 'Could not load reports.'; }); } finally { this.updateView(() => { this.loading = false; }); } }
  get visibleReports() { return this.filter === 'All' ? this.reports : this.reports.filter(r => r.status === this.filter); }
  get totalPages() { return Math.max(1, Math.ceil(this.visibleReports.length / this.pageSize)); }
  get pagedReports() { const start = (this.page - 1) * this.pageSize; return this.visibleReports.slice(start, start + this.pageSize); }
  resetPage() { this.page = 1; }
  changePage(page: number) { this.page = Math.min(this.totalPages, Math.max(1, page)); }
  count(status: Report['status']) { return this.reports.filter((report) => report.status === status).length; }
  iconFor(category: string) { return ({ furniture: 'chair-outline', plumbing: 'water-outline', electrical: 'bulb-outline', equipment: 'tv-outline' } as Record<string, string>)[category] || 'construct-outline'; }
  private updateView(update: () => void) { this.zone.run(() => { update(); this.changeDetector.detectChanges(); }); }
}
