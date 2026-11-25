import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { ServerConfigService } from './server-config.service';
import { CampusFixHttp } from '../plugins/campusfix-http.plugin';

export type User = { id: number; name: string; email: string; role: 'student' | 'admin' };
export type Report = { id: number; title: string; description: string; category: string; location_name: string | null; latitude: number | null; longitude: number | null; status: 'Pending' | 'In Progress' | 'Resolved' | 'Rejected'; created_at: string; updated_at: string; reporter_name?: string; photos?: Array<{ id: number; file_path: string; original_name?: string }> };
export type ReportPhotoUpload = { blob: Blob; filename: string };

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly tokenKey = 'campusfix.auth.token';
  private readonly userKey = 'campusfix.auth.user';
  private readonly requestTimeoutMs = 12000;
  private reportsCache?: Report[];

  constructor(private serverConfig: ServerConfigService) {}

  get user(): User | null { const stored = localStorage.getItem(this.userKey); return stored ? JSON.parse(stored) as User : null; }
  get isAuthenticated() { return Boolean(localStorage.getItem(this.tokenKey)); }

  async login(email: string, password: string) {
    const response = await this.request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, false);
    localStorage.setItem(this.tokenKey, response.token);
    localStorage.setItem(this.userKey, JSON.stringify(response.user));
    this.reportsCache = undefined;
    return response.user;
  }

  logout() { localStorage.removeItem(this.tokenKey); localStorage.removeItem(this.userKey); this.reportsCache = undefined; }
  async reports(forceRefresh = false) {
    if (!forceRefresh && this.reportsCache) return this.reportsCache;
    const reports = (await this.request<{ reports: Report[] }>('/reports')).reports;
    this.reportsCache = reports;
    return reports;
  }
  cachedReport(id: number) { return this.reportsCache?.find((report) => report.id === id); }
  report(id: number) { return this.request<{ report: Report }>(`/reports/${id}`).then((response) => response.report); }
  reportByClientId(clientId: string) { return this.request<{ reports: Report[] }>(`/reports?client_id=${encodeURIComponent(clientId)}`).then((response) => response.reports[0] || null); }
  createReport(payload: { title: string; description: string; category: string; location_name?: string; latitude?: number; longitude?: number; client_id: string; photos?: ReportPhotoUpload[] }) {
    const { photos, ...report } = payload;
    // The report is created first through Android's native HTTP client. Evidence
    // uploads are queued separately, so a WebView upload problem cannot block a
    // student from submitting the actual maintenance report.
    if (!photos?.length) return this.request<{ report: Report }>('/reports', { method: 'POST', body: JSON.stringify(report) }).then((response) => { this.addToReportsCache(response.report); return response.report; });
    const body = new FormData();
    body.append('title', report.title); body.append('description', report.description); body.append('category', report.category); body.append('client_id', report.client_id);
    if (report.location_name) body.append('location_name', report.location_name);
    if (report.latitude !== undefined) body.append('latitude', String(report.latitude));
    if (report.longitude !== undefined) body.append('longitude', String(report.longitude));
    for (const photo of photos) body.append('photos', photo.blob, photo.filename);
    return this.request<{ report: Report }>('/reports', { method: 'POST', body }).then((response) => { this.addToReportsCache(response.report); return response.report; });
  }
  addPhotos(id: number, photos: ReportPhotoUpload[]) {
    const body = new FormData();
    for (const photo of photos) body.append('photos', photo.blob, photo.filename);
    return this.request<{ report: Report }>(`/reports/${id}/photos`, { method: 'POST', body }).then((response) => response.report);
  }
  updateReport(id: number, payload: { title: string; description: string; category: string; location_name?: string; latitude?: number; longitude?: number }) { return this.request<{ report: Report }>(`/reports/${id}`, { method: 'PUT', body: JSON.stringify(payload) }).then((response) => { this.replaceCachedReport(response.report); return response.report; }); }
  updateStatus(id: number, status: Report['status']) { return this.request<{ report: Report }>(`/reports/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }).then((response) => { this.replaceCachedReport(response.report); return response.report; }); }
  deleteReport(id: number) { return this.request<void>(`/reports/${id}`, { method: 'DELETE' }).then(() => { if (this.reportsCache) this.reportsCache = this.reportsCache.filter((report) => report.id !== id); }); }

  private async request<T>(path: string, options: RequestInit = {}, authenticated = true, retriedAfterDiscovery = false): Promise<T> {
    const headers: Record<string, string> = { ...(options.headers as Record<string, string> || {}) };
    if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (authenticated) { const token = localStorage.getItem(this.tokenKey); if (token) headers['Authorization'] = `Bearer ${token}`; }
    if (Capacitor.isNativePlatform() && !(options.body instanceof FormData)) {
      let response: { status: number; body: string };
      try {
        response = await this.withTimeout(CampusFixHttp.request({ url: `${this.serverConfig.apiBaseUrl}${path}`, method: options.method || 'GET', headers, body: typeof options.body === 'string' ? options.body : undefined, connectTimeout: 3000, readTimeout: 5000 }), 7000);
      } catch (error) {
        if (!retriedAfterDiscovery) {
          const foundServer = await this.serverConfig.discoverOnLocalNetwork();
          if (foundServer) return this.request<T>(path, options, authenticated, true);
        }
        throw new Error('Could not reach the CampusFix server. Check that the phone and laptop are on the same Wi-Fi.');
      }
      const payload = JSON.parse(response.body || '{}');
      if (response.status < 200 || response.status >= 300 || !payload.ok) throw new Error(payload.message || 'Request failed.');
      return payload as T;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), this.requestTimeoutMs);
    try {
      const response = await fetch(`${this.serverConfig.apiBaseUrl}${path}`, { ...options, headers, signal: controller.signal });
      const payload = await response.json().catch(() => ({ message: 'The API returned an invalid response.' }));
      if (!response.ok || !payload.ok) throw new Error(payload.message || 'Request failed.');
      return payload as T;
    } catch (error) {
      if (Capacitor.isNativePlatform() && !retriedAfterDiscovery) {
        const foundServer = await this.serverConfig.discoverOnLocalNetwork();
        if (foundServer) return this.request<T>(path, options, authenticated, true);
      }
      if (error instanceof DOMException && error.name === 'AbortError') throw new Error('The CampusFix server did not respond. Check the Wi-Fi connection and try again.');
      if (error instanceof TypeError && error.message.toLowerCase().includes('fetch')) throw new Error('Could not reach the CampusFix server. Check that the phone and laptop are on the same Wi-Fi.');
      throw error;
    } finally { window.clearTimeout(timeout); }
  }

  private replaceCachedReport(updated: Report) {
    if (!this.reportsCache) return;
    this.reportsCache = this.reportsCache.map((report) => report.id === updated.id ? { ...report, ...updated } : report);
  }

  private addToReportsCache(created: Report) {
    this.reportsCache = [created, ...(this.reportsCache || []).filter((report) => report.id !== created.id)];
  }

  private withTimeout<T>(request: Promise<T>, timeoutMs: number): Promise<T> {
    let timeoutId: number | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timeoutId = window.setTimeout(() => reject(new Error('The CampusFix server took too long to respond. Please try again.')), timeoutMs);
    });
    return Promise.race([request, timeout]).finally(() => { if (timeoutId !== undefined) window.clearTimeout(timeoutId); });
  }
}
