import { Component } from '@angular/core';
import { SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { ApiService, ReportPhotoUpload } from '../services/api.service';
import { OfflineDraftsService, OfflineReportDraft } from '../services/offline-drafts.service';
import { UploadQueueService } from '../services/upload-queue.service';
import { LocationMapService } from '../services/location-map.service';

type CapturedPhoto = ReportPhotoUpload & { preview: string; localPath: string };

@Component({ selector: 'app-report-form', templateUrl: './report-form.page.html', styleUrls: ['./report-form.page.scss'], standalone: false })
export class ReportFormPage {
  title = ''; description = ''; category = ''; locationCaptured = false;
  latitude?: number; longitude?: number; locationName = '';
  locationMapUrl: SafeResourceUrl | null = null;
  locationMapVisible = false;
  photos: CapturedPhoto[] = [];
  takingPhoto = false; locating = false; submitting = false; savingDraft = false;
  editingId?: number; draftId?: number;
  private readonly clientId = crypto.randomUUID();

  constructor(private router: Router, private route: ActivatedRoute, private toastController: ToastController, private api: ApiService, private drafts: OfflineDraftsService, private uploads: UploadQueueService, public maps: LocationMapService) {
    const id = Number(route.snapshot.paramMap.get('id'));
    this.editingId = id || undefined;
    const draft = Number(route.snapshot.queryParamMap.get('draft'));
    this.draftId = draft || undefined;
  }

  ionViewWillEnter() { if (this.editingId) void this.loadReport(); else if (this.draftId) void this.loadDraft(); }

  async loadReport() {
    try {
      const report = await this.api.report(this.editingId!);
      this.title = report.title;
      this.description = report.description;
      this.category = report.category[0].toUpperCase() + report.category.slice(1);
      this.latitude = report.latitude ?? undefined;
      this.longitude = report.longitude ?? undefined;
      this.locationName = report.location_name || '';
      this.locationCaptured = this.latitude !== undefined && this.longitude !== undefined;
      this.locationMapUrl = this.maps.preview(this.latitude, this.longitude);
    } catch { await this.router.navigateByUrl('/reports'); }
  }

  async loadDraft() {
    const ownerEmail = this.api.user?.email;
    if (!ownerEmail || !this.draftId) return;
    const draft = await this.drafts.get(this.draftId, ownerEmail);
    if (!draft) { await this.showToast('That draft is no longer available.', 'warning'); await this.router.navigateByUrl('/drafts'); return; }
    this.title = draft.title;
    this.description = draft.description;
    this.category = draft.category;
    this.locationName = draft.locationName;
    this.latitude = draft.latitude;
    this.longitude = draft.longitude;
    this.locationCaptured = draft.latitude !== undefined && draft.longitude !== undefined;
    this.locationMapUrl = this.maps.preview(this.latitude, this.longitude);
    this.photos = draft.photos.map((photo) => ({ filename: photo.filename, preview: photo.preview, localPath: photo.localPath || '', blob: this.dataUrlToBlob(photo.preview) }));
  }

  async takePhoto() {
    if (this.photos.length >= 5) { await this.showToast('You can attach up to 5 photos.', 'warning'); return; }
    this.takingPhoto = true;
    try {
      const photo = await Camera.getPhoto({ quality: 50, width: 1024, allowEditing: false, resultType: CameraResultType.Base64, source: CameraSource.Prompt, saveToGallery: false, correctOrientation: true });
      if (!photo.base64String) throw new Error('The camera did not return an image.');
      const extension = photo.format === 'png' ? 'png' : 'jpg';
      const filename = `campusfix-${Date.now()}-${this.photos.length + 1}.${extension}`;
      const mimeType = extension === 'png' ? 'image/png' : 'image/jpeg';
      const blob = this.base64ToBlob(photo.base64String, mimeType);
      const saved = await Filesystem.writeFile({ path: `evidence/${filename}`, data: photo.base64String, directory: Directory.Data, recursive: true });
      this.photos.push({ blob, filename, localPath: saved.uri, preview: `data:${mimeType};base64,${photo.base64String}` });
      await Haptics.impact({ style: ImpactStyle.Light });
      await this.showToast('Photo saved and ready to attach.', 'success');
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('cancel')) return;
      await Haptics.notification({ type: NotificationType.Warning });
      await this.showToast(error instanceof Error ? error.message : 'Could not take a photo.', 'danger');
    } finally { this.takingPhoto = false; }
  }

  removePhoto(index: number) { this.photos.splice(index, 1); void Haptics.impact({ style: ImpactStyle.Light }); }

  async captureLocation() {
    this.locating = true;
    try {
      const permission = await Geolocation.requestPermissions();
      if (permission.location === 'denied') throw new Error('Location permission was not allowed.');
      const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
      this.latitude = position.coords.latitude;
      this.longitude = position.coords.longitude;
      this.locationName = `GPS: ${this.latitude.toFixed(6)}, ${this.longitude.toFixed(6)}`;
      this.locationCaptured = true;
      this.locationMapUrl = this.maps.preview(this.latitude, this.longitude);
      this.locationMapVisible = false;
      await Haptics.impact({ style: ImpactStyle.Medium });
      await this.showToast('Current GPS location attached.', 'success');
    } catch (error) {
      await Haptics.notification({ type: NotificationType.Warning });
      await this.showToast(error instanceof Error ? error.message : 'Could not capture your location.', 'danger');
    } finally { this.locating = false; }
  }

  toggleLocationMap() {
    this.locationMapVisible = !this.locationMapVisible;
  }

  async saveDraft(automatic = false): Promise<boolean> {
    const ownerEmail = this.api.user?.email;
    if (!ownerEmail) { await this.showToast('Sign in is required to save a draft.', 'danger'); return false; }
    const draft: OfflineReportDraft = {
      id: this.draftId,
      ownerEmail,
      title: this.title,
      description: this.description,
      category: this.category,
      locationName: this.locationName,
      latitude: this.latitude,
      longitude: this.longitude,
      photos: this.photos.map(({ filename, preview, localPath }) => ({ filename, preview, localPath })),
      updatedAt: new Date().toISOString(),
    };
    this.savingDraft = true;
    try {
      this.draftId = await this.drafts.save(draft);
      if (!this.draftId) throw new Error('The draft could not be saved on this device.');
      if (automatic) return true;
      await Haptics.notification({ type: NotificationType.Success });
      await this.showToast('Draft saved on this device.', 'success');
      await this.router.navigateByUrl('/drafts', { replaceUrl: true });
      return true;
    } catch (error) {
      await Haptics.notification({ type: NotificationType.Error });
      await this.showToast(error instanceof Error ? error.message : 'Could not save the offline draft.', 'danger');
      return false;
    } finally {
      this.savingDraft = false;
    }
  }

  async submit() {
    this.submitting = true;
    try {
      const payload = { title: this.title, description: this.description, category: this.category.toLowerCase(), location_name: this.locationName || undefined, latitude: this.latitude, longitude: this.longitude };
      const photos = [...this.photos];
      const report = this.editingId
        ? await this.api.updateReport(this.editingId, payload)
        : await this.api.createReport({ ...payload, client_id: this.clientId });
      if (this.draftId && !this.editingId) await this.drafts.remove(this.draftId, this.api.user?.email || '');
      await Haptics.notification({ type: NotificationType.Success });
      await this.showToast(this.editingId ? 'Report updated successfully.' : (photos.length ? 'Report submitted. Photo upload will continue safely in the background.' : 'Report submitted successfully.'), 'success');
      await this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
      if (!this.editingId && photos.length) void this.queueEvidence(report.id, photos);
    } catch (error) {
      if (!this.editingId && this.isNetworkIssue(error)) {
        const acceptedReport = await this.api.reportByClientId(this.clientId).catch(() => null);
        if (acceptedReport) {
          if (this.draftId) await this.drafts.remove(this.draftId, this.api.user?.email || '');
          await Haptics.notification({ type: NotificationType.Success });
          await this.showToast('Report submitted successfully.', 'success');
          await this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
          return;
        }
        const saved = await this.saveDraft(true);
        if (saved) {
          await Haptics.notification({ type: NotificationType.Warning });
          await this.showToast('You appear to be offline. This report was saved as a draft.', 'warning');
          await this.router.navigateByUrl('/drafts', { replaceUrl: true });
        }
      } else {
        await Haptics.notification({ type: NotificationType.Error });
        await this.showToast(error instanceof Error ? error.message : 'Could not submit report.', 'danger');
      }
    } finally { this.submitting = false; }
  }

  private async queueEvidence(reportId: number, photos: CapturedPhoto[]) {
    const ownerEmail = this.api.user?.email;
    if (!ownerEmail) return;
    this.uploads.enqueue(reportId, ownerEmail, photos.map(({ filename, preview, localPath }) => ({ filename, preview, localPath })));
    const result = await this.uploads.sync(ownerEmail);
    if (result.uploaded) {
      await this.showToast(`${photos.length} photo${photos.length === 1 ? '' : 's'} uploaded.`, 'success');
    } else {
      await Haptics.notification({ type: NotificationType.Warning });
      await this.showToast('Your report was submitted. Its photo upload is queued; retry it from Offline drafts and sync.', 'warning');
    }
  }

  private base64ToBlob(base64: string, type: string) {
    const bytes = atob(base64);
    const values = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) values[i] = bytes.charCodeAt(i);
    return new Blob([values], { type });
  }

  private dataUrlToBlob(dataUrl: string) {
    const [metadata, base64] = dataUrl.split(',');
    return this.base64ToBlob(base64 || '', metadata.match(/data:(.*?);/)?.[1] || 'image/jpeg');
  }

  private isNetworkIssue(error: unknown) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    return !navigator.onLine || message.includes('failed to fetch') || message.includes('network') || message.includes('connection') || message.includes('could not reach');
  }

  private async showToast(message: string, color: 'success' | 'warning' | 'danger') {
    const toast = await this.toastController.create({ message, duration: 2200, color, position: 'bottom' });
    await toast.present();
  }
}
