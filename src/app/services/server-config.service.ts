import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../environments/environment';
import { CampusFixDiscovery } from '../plugins/campusfix-discovery.plugin';

@Injectable({ providedIn: 'root' })
export class ServerConfigService {
  private readonly storageKey = 'campusfix.server-url';
  private readonly serverVersionKey = 'campusfix.server-url-version';

  get serverUrl() {
    const savedVersion = Number(localStorage.getItem(this.serverVersionKey));
    return savedVersion === environment.appVersionCode ? (localStorage.getItem(this.storageKey) || this.defaultServerUrl) : this.defaultServerUrl;
  }
  get apiBaseUrl() { return `${this.serverUrl}/api`; }
  get updateManifestUrl() { return `${this.apiBaseUrl}/app-update`; }

  save(serverUrl: string) {
    const normalized = this.normalize(serverUrl);
    localStorage.setItem(this.storageKey, normalized);
    localStorage.setItem(this.serverVersionKey, String(environment.appVersionCode));
    return normalized;
  }

  reset() { localStorage.removeItem(this.storageKey); localStorage.removeItem(this.serverVersionKey); }

  async discoverOnLocalNetwork() {
    // A Funnel URL is stable and works beyond the local Wi-Fi. Do not replace
    // it with a temporary LAN address during sign-in.
    if (this.defaultServerUrl.startsWith('https://')) return null;
    if (!Capacitor.isNativePlatform()) return null;
    try {
      const response = await CampusFixDiscovery.discover({ timeout: 1600 });
      return response.ok ? this.save(response.serverUrl) : null;
    } catch {
      return null;
    }
  }

  normalize(serverUrl: string) {
    const candidate = serverUrl.trim().match(/^https?:\/\//i) ? serverUrl.trim() : `http://${serverUrl.trim()}`;
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) throw new Error('Enter a valid server address, such as http://192.168.1.101:3000');
    return parsed.origin + parsed.pathname.replace(/\/$/, '').replace(/\/api$/, '');
  }

  private get defaultServerUrl() { return environment.apiBaseUrl.replace(/\/api$/, ''); }
}
