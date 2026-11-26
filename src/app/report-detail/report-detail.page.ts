import { ChangeDetectorRef, Component, ElementRef, NgZone, ViewChild } from '@angular/core';
import { SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { environment } from '../../environments/environment';
import { ApiService, Report } from '../services/api.service';
import { CampusFixHttp } from '../plugins/campusfix-http.plugin';
import * as L from 'leaflet';
import { DirectionSummary, LocationMapService } from '../services/location-map.service';
@Component({ selector: 'app-report-detail', templateUrl: './report-detail.page.html', styleUrls: ['./report-detail.page.scss'], standalone: false })
export class ReportDetailPage {
  id = 1; report?: Report; loading = true; error = ''; selectedStatus: Report['status'] = 'Pending'; updatingStatus = false;
  photoSources: Record<string, string> = {};
  failedPhotos: Record<string, boolean> = {};
  mapPreview: SafeResourceUrl | null = null;
  mapModalOpen = false;
  locatingForDirections = false;
  navigation?: DirectionSummary | null;
  @ViewChild('navigationMap') navigationMapElement?: ElementRef<HTMLDivElement>;
  private navigationLeafletMap?: L.Map;
  private reportMarker?: L.Marker;
  private adminMarker?: L.Marker;
  private adminLocation?: L.LatLng;
  constructor(route: ActivatedRoute, private router: Router, public api: ApiService, private alertController: AlertController, private toastController: ToastController, private zone: NgZone, private changeDetector: ChangeDetectorRef, public maps: LocationMapService) { this.id = Number(route.snapshot.paramMap.get('id')) || 1; }
  get isAdmin() { return this.api.user?.role === 'admin'; }
  ionViewWillEnter() { this.loadReport(); }
  async loadReport() {
    const cached = this.api.cachedReport(this.id);
    this.zone.run(() => { this.report = cached; this.mapPreview = this.maps.preview(cached?.latitude, cached?.longitude); this.selectedStatus = cached?.status || 'Pending'; this.loading = !cached; this.error = ''; this.photoSources = {}; this.failedPhotos = {}; this.refreshView(); });
    try {
      const report = await this.withTimeout(this.api.report(this.id), 7000);
      this.zone.run(() => { this.report = report; this.mapPreview = this.maps.preview(report.latitude, report.longitude); this.selectedStatus = report.status; this.error = ''; this.refreshView(); });
      void this.loadPhotoSources(report);
    } catch (error) {
      this.zone.run(() => { this.error = cached ? '' : (error instanceof Error ? error.message : 'Could not load this report.'); this.refreshView(); });
    } finally {
      this.zone.run(() => { this.loading = false; this.refreshView(); });
    }
  }
  private withTimeout<T>(request: Promise<T>, timeoutMs: number) {
    let timeoutId: number | undefined;
    const timeout = new Promise<never>((_resolve, reject) => { timeoutId = window.setTimeout(() => reject(new Error('This report took too long to load. Check the server connection and try again.')), timeoutMs); });
    return Promise.race([request, timeout]).finally(() => { if (timeoutId !== undefined) window.clearTimeout(timeoutId); });
  }
  async saveStatus() {
    if (!this.report || !this.isAdmin) return;
    this.zone.run(() => { this.updatingStatus = true; this.refreshView(); });
    try {
      const report = await this.withTimeout(this.api.updateStatus(this.id, this.selectedStatus), 7000);
      this.zone.run(() => { this.report = report; this.selectedStatus = report.status; this.refreshView(); });
      const toast = await this.toastController.create({ message: 'Report status updated.', duration: 1600, color: 'success' });
      await toast.present();
      await this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
    } catch (error) {
      const toast = await this.toastController.create({ message: error instanceof Error ? error.message : 'Could not update status.', duration: 2200, color: 'danger' });
      await toast.present();
    } finally {
      this.zone.run(() => { this.updatingStatus = false; this.refreshView(); });
    }
  }
  async deleteReport() { if (!this.report || this.report.status !== 'Pending') return; const alert = await this.alertController.create({ header: 'Delete report?', message: 'This pending report will be permanently deleted.', buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Delete', role: 'destructive', handler: async () => { try { await this.api.deleteReport(this.id); const toast = await this.toastController.create({ message: 'Report deleted.', duration: 1600, color: 'success' }); await toast.present(); await this.router.navigateByUrl('/reports'); } catch (error) { const toast = await this.toastController.create({ message: error instanceof Error ? error.message : 'Could not delete report.', duration: 2200, color: 'danger' }); await toast.present(); } } }] }); await alert.present(); }
  iconFor(category?: string) { return ({ furniture: 'chair-outline', plumbing: 'water-outline', electrical: 'bulb-outline', equipment: 'tv-outline' } as Record<string, string>)[category || ''] || 'construct-outline'; }
  photoUrl(path: string) { return `${environment.apiBaseUrl.replace(/\/api$/, '')}${path}`; }
  photoSource(path: string) { return this.photoSources[path] || (Capacitor.isNativePlatform() ? '' : this.photoUrl(path)); }
  private async loadPhotoSources(report: Report) {
    if (!Capacitor.isNativePlatform() || !report.photos?.length) return;
    await Promise.all(report.photos.map(async (photo) => {
      try {
        const response = await CampusFixHttp.getImage({ url: this.photoUrl(photo.file_path), connectTimeout: 3000, readTimeout: 8000 });
        if (response.status < 200 || response.status >= 300 || !response.base64) throw new Error('Photo download failed.');
        this.zone.run(() => { this.photoSources[photo.file_path] = `data:${response.mimeType || 'image/jpeg'};base64,${response.base64}`; this.refreshView(); });
      } catch {
        this.zone.run(() => { this.failedPhotos[photo.file_path] = true; this.refreshView(); });
      }
    }));
  }
  openMap() {
    if (!this.report?.latitude || !this.report.longitude) return;
    this.mapModalOpen = true;
    this.navigation = null;
    this.adminLocation = undefined;
    this.refreshView();
    void this.findDirectionFromCurrentLocation();
  }
  onDirectionsPresented() { this.initializeNavigationMap(); }
  closeMap() { this.mapModalOpen = false; this.adminLocation = undefined; this.destroyNavigationMap(); }
  async findDirectionFromCurrentLocation() {
    if (!this.report?.latitude || !this.report.longitude) return;
    this.locatingForDirections = true;
    try {
      const permission = await Geolocation.requestPermissions();
      if (permission.location === 'denied') throw new Error('Location permission was not allowed.');
      const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
      this.zone.run(() => {
        this.navigation = this.maps.directionTo(position.coords.latitude, position.coords.longitude, this.report!.latitude, this.report!.longitude);
        this.updateAdminMarker(position.coords.latitude, position.coords.longitude);
        this.refreshView();
      });
    } catch (error) {
      const toast = await this.toastController.create({ message: error instanceof Error ? error.message : 'Could not get your current location.', duration: 2200, color: 'warning' });
      await toast.present();
    } finally { this.zone.run(() => { this.locatingForDirections = false; this.refreshView(); }); }
  }
  private initializeNavigationMap() {
    if (!this.report?.latitude || !this.report.longitude || !this.navigationMapElement?.nativeElement) return;
    this.destroyNavigationMap();
    const reportLocation = L.latLng(this.report.latitude, this.report.longitude);
    this.navigationLeafletMap = L.map(this.navigationMapElement.nativeElement, { zoomControl: true }).setView(reportLocation, 17);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(this.navigationLeafletMap);
    this.reportMarker = L.marker(reportLocation, { icon: this.markerIcon('report'), title: 'Reported issue' })
      .addTo(this.navigationLeafletMap)
      .bindPopup('Reported issue');
    window.setTimeout(() => this.navigationLeafletMap?.invalidateSize(), 0);
    if (this.adminLocation) this.updateAdminMarker(this.adminLocation.lat, this.adminLocation.lng);
  }
  private updateAdminMarker(latitude: number, longitude: number) {
    const currentLocation = L.latLng(latitude, longitude);
    this.adminLocation = currentLocation;
    if (!this.navigationLeafletMap) return;
    if (this.adminMarker) this.adminMarker.setLatLng(currentLocation);
    else this.adminMarker = L.marker(currentLocation, { icon: this.markerIcon('admin'), title: 'Your current location' }).addTo(this.navigationLeafletMap).bindPopup('Your current location');
    const reportLocation = L.latLng(this.report!.latitude!, this.report!.longitude!);
    this.navigationLeafletMap.fitBounds(L.latLngBounds([reportLocation, currentLocation]), { padding: [42, 42], maxZoom: 17 });
  }
  private markerIcon(type: 'report' | 'admin') {
    const color = type === 'report' ? '#cf3e37' : '#2376ce';
    const label = type === 'report' ? 'Report' : 'You';
    return L.divIcon({
      className: 'campusfix-map-marker-wrap',
      html: `<span class="campusfix-map-marker" style="background:${color}"></span><small>${label}</small>`,
      iconSize: [45, 39],
      iconAnchor: [22, 30],
    });
  }
  private destroyNavigationMap() {
    this.navigationLeafletMap?.remove();
    this.navigationLeafletMap = undefined;
    this.reportMarker = undefined;
    this.adminMarker = undefined;
  }
  private refreshView() { this.changeDetector.detectChanges(); }
}
