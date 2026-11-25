import { Component, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../environments/environment';
import { ApiService } from '../services/api.service';
import { ServerConfigService } from '../services/server-config.service';
import { AppUpdate } from '../plugins/app-update.plugin';
import { CampusFixHttp } from '../plugins/campusfix-http.plugin';

type UpdateResponse = {
  ok: boolean;
  version_code?: number;
  version_name?: string;
  apk_url?: string;
  message?: string;
};
@Component({ selector: 'app-login', templateUrl: './login.page.html', styleUrls: ['./login.page.scss'], standalone: false })
export class LoginPage {
  role = 'Student'; email = ''; password = '';
  passwordVisible = false;
  checkingForUpdate = false;
  readonly appVersion = `Version ${environment.appVersionName}`;

  constructor(private router: Router, private toastController: ToastController, private api: ApiService, private serverConfig: ServerConfigService, private zone: NgZone) {}

  ionViewWillEnter() { void this.serverConfig.discoverOnLocalNetwork(); }

  togglePasswordVisibility() { this.passwordVisible = !this.passwordVisible; }

  async signIn() {
    await this.serverConfig.discoverOnLocalNetwork();
    try {
      const user = await this.api.login(this.email, this.password);
      await this.zone.run(() => this.showUpdateMessage(`Welcome back, ${user.name}.`));
      await this.zone.run(() => this.router.navigateByUrl(user.role === 'admin' ? '/reports' : '/home'));
    } catch (error) {
      await this.showUpdateMessage(error instanceof Error ? error.message : 'Could not sign in.');
    }
  }

  async checkForUpdates() {
    this.zone.run(() => { this.checkingForUpdate = true; });
    try {
      await this.serverConfig.discoverOnLocalNetwork();
      const response = Capacitor.isNativePlatform()
        ? await CampusFixHttp.request({ url: this.serverConfig.updateManifestUrl, headers: { Accept: 'application/json' }, connectTimeout: 3000, readTimeout: 5000 })
        : undefined;
      const browserResponse = response ? undefined : await fetch(this.serverConfig.updateManifestUrl, { headers: { Accept: 'application/json' } });
      const update = (response ? JSON.parse(response.body || '{}') : await browserResponse!.json()) as UpdateResponse;
      const status = response ? response.status : browserResponse!.status;
      if (status < 200 || status >= 300 || !update.ok) throw new Error(update.message || 'Could not check for updates.');
      if (!update.version_code || update.version_code <= environment.appVersionCode) {
        await this.showUpdateMessage('CampusFix is up to date.');
        return;
      }
      if (!update.apk_url) throw new Error('The update server did not provide an APK link.');
      try {
        await AppUpdate.download({ url: update.apk_url, filename: `CampusFix-${update.version_name || update.version_code}.apk` });
        await this.showUpdateMessage(`Version ${update.version_name || update.version_code} is downloading. Tap the Android download notification when it finishes.`);
      } catch {
        await this.showUpdateMessage('Android could not start the download. Please install the newest APK directly from Chrome.');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not check for updates. Open Server connection and verify the laptop address.';
      await this.showUpdateMessage(message);
    } finally { this.zone.run(() => { this.checkingForUpdate = false; }); }
  }

  private async showUpdateMessage(message: string) {
    const toast = await this.toastController.create({ message, duration: 2500, position: 'bottom', color: 'medium' });
    await toast.present();
  }
}
