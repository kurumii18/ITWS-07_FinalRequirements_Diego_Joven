import { Component } from '@angular/core';
import { ServerConfigService } from '../services/server-config.service';

@Component({ selector: 'app-connection', templateUrl: './connection.page.html', styleUrls: ['./connection.page.scss'], standalone: false })
export class ConnectionPage {
  serverUrl = '';
  testing = false;
  connected = false;
  message = '';

  constructor(private serverConfig: ServerConfigService) { this.serverUrl = serverConfig.serverUrl; }

  async testAndSave() {
    this.testing = true;
    this.message = '';
    try {
      const serverUrl = this.serverConfig.normalize(this.serverUrl);
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      const response = await fetch(`${serverUrl}/api/health`, { headers: { Accept: 'application/json' }, signal: controller.signal });
      window.clearTimeout(timeout);
      const data = await response.json().catch(() => ({}));
      if (response.status < 200 || response.status >= 300 || !data?.ok) throw new Error(data?.message || 'The server did not return a healthy response.');
      this.serverUrl = this.serverConfig.save(serverUrl);
      this.connected = true;
      this.message = 'Connected. Sign in, sync drafts, and check for updates will use this server.';
    } catch (error) {
      this.connected = false;
      this.message = error instanceof Error ? `Could not connect in time. Check that the CampusFix server is running and that both devices use the same Wi-Fi. ${error.message}` : 'Could not connect in time. Check that the CampusFix server is running and that both devices use the same Wi-Fi.';
    } finally { this.testing = false; }
  }

  reset() {
    this.serverConfig.reset();
    this.serverUrl = this.serverConfig.serverUrl;
    this.connected = false;
    this.message = 'Restored the address included with this app version.';
  }
}
