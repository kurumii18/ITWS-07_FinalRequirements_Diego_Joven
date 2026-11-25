import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService, Report } from '../services/api.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {
  reports: Report[] = [];
  loading = false;
  error = '';

  constructor(public api: ApiService, private zone: NgZone, private router: Router, private changeDetector: ChangeDetectorRef) {}

  // This portal uses Angular router-outlet, so use Angular's lifecycle hook
  // rather than an Ionic page hook to load the Overview data.
  ngOnInit() { void this.loadReports(this.isAdmin); }

  // Staff need a slightly wider snapshot of the live queue on Overview.
  get recentReports() { return this.reports.slice(0, this.isAdmin ? 4 : 3); }
  get isAdmin() { return this.api.user?.role === 'admin'; }

  async createReport() { await this.zone.run(() => this.router.navigateByUrl('/reports/new')); }

  count(status: Report['status']) { return this.reports.filter((report) => report.status === status).length; }

  iconFor(category: string) {
    const icons: Record<string, string> = {
      Furniture: 'chair-outline', Plumbing: 'water-outline', Electrical: 'bulb-outline',
      Cleaning: 'sparkles-outline', Safety: 'shield-checkmark-outline', Other: 'build-outline',
    };
    return icons[category] || 'build-outline';
  }

  async loadReports(forceRefresh = false) {
    this.updateView(() => { this.loading = true; this.error = ''; });
    try { const reports = await this.api.reports(forceRefresh); this.updateView(() => { this.reports = reports; }); }
    catch (error) { this.updateView(() => { this.error = error instanceof Error ? error.message : 'Could not load your reports.'; }); }
    finally { this.updateView(() => { this.loading = false; }); }
  }

  private updateView(update: () => void) { this.zone.run(() => { update(); this.changeDetector.detectChanges(); }); }
}
