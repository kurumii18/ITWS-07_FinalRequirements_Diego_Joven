import { Injectable } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

export type DirectionSummary = {
  distanceMeters: number;
  distanceLabel: string;
  bearing: number;
  directionLabel: string;
};

@Injectable({ providedIn: 'root' })
export class LocationMapService {
  constructor(private sanitizer: DomSanitizer) {}

  staticPreview(latitude?: number | null, longitude?: number | null) {
    if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) return null;
    const marker = `${latitude.toFixed(6)},${longitude.toFixed(6)},red-pushpin`;
    return `https://staticmap.openstreetmap.de/staticmap.php?center=${latitude.toFixed(6)},${longitude.toFixed(6)}&zoom=17&size=640x400&maptype=mapnik&markers=${encodeURIComponent(marker)}`;
  }

  staticDirectionsPreview(reportLatitude?: number | null, reportLongitude?: number | null, currentLatitude?: number | null, currentLongitude?: number | null) {
    if ([reportLatitude, reportLongitude, currentLatitude, currentLongitude].some((value) => value === undefined || value === null)) return null;
    const centerLatitude = (reportLatitude! + currentLatitude!) / 2;
    const centerLongitude = (reportLongitude! + currentLongitude!) / 2;
    const markers = [
      `${reportLatitude!.toFixed(6)},${reportLongitude!.toFixed(6)},red-pushpin`,
      `${currentLatitude!.toFixed(6)},${currentLongitude!.toFixed(6)},blue-pushpin`,
    ].join('|');
    return `https://staticmap.openstreetmap.de/staticmap.php?center=${centerLatitude.toFixed(6)},${centerLongitude.toFixed(6)}&zoom=16&size=720x500&maptype=mapnik&markers=${encodeURIComponent(markers)}`;
  }

  preview(latitude?: number | null, longitude?: number | null, currentLatitude?: number | null, currentLongitude?: number | null): SafeResourceUrl | null {
    if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) return null;
    const points = [{ latitude, longitude }];
    if (currentLatitude !== undefined && currentLatitude !== null && currentLongitude !== undefined && currentLongitude !== null) points.push({ latitude: currentLatitude, longitude: currentLongitude });
    const latitudes = points.map((point) => point.latitude);
    const longitudes = points.map((point) => point.longitude);
    const latitudePadding = Math.max(0.0025, (Math.max(...latitudes) - Math.min(...latitudes)) * 0.35);
    const longitudePadding = Math.max(0.0035, (Math.max(...longitudes) - Math.min(...longitudes)) * 0.35);
    const bbox = [Math.min(...longitudes) - longitudePadding, Math.min(...latitudes) - latitudePadding, Math.max(...longitudes) + longitudePadding, Math.max(...latitudes) + latitudePadding].map((value) => value.toFixed(6)).join('%2C');
    const url = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude.toFixed(6)}%2C${longitude.toFixed(6)}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  directionTo(fromLatitude?: number | null, fromLongitude?: number | null, toLatitude?: number | null, toLongitude?: number | null): DirectionSummary | null {
    if ([fromLatitude, fromLongitude, toLatitude, toLongitude].some((value) => value === undefined || value === null)) return null;
    const radians = (value: number) => value * Math.PI / 180;
    const earthRadius = 6371000;
    const latitudeDifference = radians(toLatitude! - fromLatitude!);
    const longitudeDifference = radians(toLongitude! - fromLongitude!);
    const haversine = Math.sin(latitudeDifference / 2) ** 2 + Math.cos(radians(fromLatitude!)) * Math.cos(radians(toLatitude!)) * Math.sin(longitudeDifference / 2) ** 2;
    const distanceMeters = 2 * earthRadius * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
    const y = Math.sin(longitudeDifference) * Math.cos(radians(toLatitude!));
    const x = Math.cos(radians(fromLatitude!)) * Math.sin(radians(toLatitude!)) - Math.sin(radians(fromLatitude!)) * Math.cos(radians(toLatitude!)) * Math.cos(longitudeDifference);
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    const directions = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
    const directionLabel = directions[Math.round(bearing / 45) % 8];
    return { distanceMeters, distanceLabel: distanceMeters < 1000 ? `${Math.round(distanceMeters)} m away` : `${(distanceMeters / 1000).toFixed(1)} km away`, bearing, directionLabel };
  }
}
