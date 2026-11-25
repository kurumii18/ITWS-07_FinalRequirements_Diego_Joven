import { ChangeDetectorRef, Component, NgZone } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { ServerConfigService } from '../services/server-config.service';
import { CampusFixHttp } from '../plugins/campusfix-http.plugin';

@Component({ selector: 'app-connection', templateUrl: './connection.page.html', styleUrls: ['./connection.page.scss'], standalone: false })
export class ConnectionPage {
  serverUrl = '';
  testing = false;
  discovering = false;
  connected = false;
  message = '';

  constructor(private serverConfig: ServerConfigService, private zone: NgZone, private changeDetector: ChangeDetectorRef) { this.serverUrl = serverConfig.serverUrl; }

  async testAndSave() {
    this.zone.run(() => { this.testing = true; this.message = ''; this.refreshView(); });
    try {
      const serverUrl = this.serverConfig.normalize(this.serverUrl);
      const response = Capacitor.isNativePlatform()
        ? await CampusFixHttp.request({ url: `${serverUrl}/api/health`, headers: { Accept: 'application/json' }, connectTimeout: 3000, readTimeout: 5000 })
        : undefined;
      const browserResponse = response ? undefined : await fetch(`${serverUrl}/api/health`, { headers: { Accept: 'application/json' } });
      const data = response ? JSON.parse(response.body || '{}') : await browserResponse!.json().catch(() => ({}));
      const status = response ? response.status : browserResponse!.status;
      if (status < 200 || status >= 300 || !data?.ok) throw new Error(data?.message || 'The server did not return a healthy response.');
      this.zone.run(() => {
        this.serverUrl = this.serverConfig.save(serverUrl);
        this.connected = true;
        this.message = 'Connected. Sign in, sync drafts, and check for updates will use this server.';
        this.refreshView();
      });
    } catch (error) {
      this.zone.run(() => { this.connected = false; this.message = error instanceof Error ? `Could not connect in time. Check that the CampusFix server is running and that both devices use the same Wi-Fi. ${error.message}` : 'Could not connect in time. Check that the CampusFix server is running and that both devices use the same Wi-Fi.'; this.refreshView(); });
    } finally { this.zone.run(() => { this.testing = false; this.refreshView(); }); }
  }

  async findServerAutomatically() {
    this.zone.run(() => { this.discovering = true; this.message = ''; this.refreshView(); });
    try {
      const serverUrl = await this.serverConfig.discoverOnLocalNetwork();
      if (!serverUrl) throw new Error('CampusFix was not found. Keep both devices on the same Wi-Fi and start the server on the laptop.');
      this.zone.run(() => { this.serverUrl = serverUrl; this.message = `Found CampusFix at ${serverUrl}. Testing the connection...`; this.connected = false; this.refreshView(); });
      await this.testAndSave();
    } catch (error) {
      this.zone.run(() => { this.connected = false; this.message = error instanceof Error ? error.message : 'CampusFix was not found on this Wi-Fi network.'; this.refreshView(); });
    } finally { this.zone.run(() => { this.discovering = false; this.refreshView(); }); }
  }

  reset() {
    this.serverConfig.reset();
    this.serverUrl = this.serverConfig.serverUrl;
    this.connected = false;
    this.message = 'Restored the address included with this app version.';
  }

  private refreshView() { this.changeDetector.detectChanges(); }
}
