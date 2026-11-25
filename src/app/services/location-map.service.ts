import { Injectable } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Browser } from '@capacitor/browser';

@Injectable({ providedIn: 'root' })
export class LocationMapService {
  constructor(private sanitizer: DomSanitizer) {}

  preview(latitude?: number | null, longitude?: number | null): SafeResourceUrl | null {
    if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) return null;
    const latitudeDelta = 0.0025;
    const longitudeDelta = 0.0035;
    const bbox = [longitude - longitudeDelta, latitude - latitudeDelta, longitude + longitudeDelta, latitude + latitudeDelta].map((value) => value.toFixed(6)).join('%2C');
    const url = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude.toFixed(6)}%2C${longitude.toFixed(6)}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  async openDirections(latitude?: number | null, longitude?: number | null) {
    if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) return;
    await Browser.open({ url: `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking` });
  }
}
