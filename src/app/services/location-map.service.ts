import { Injectable } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

export type DirectionSummary = {
  distanceMeters: number;
  distanceLabel: string;
  bearing: number;
  directionLabel: string;
};

export type MapPinPosition = { left: number; top: number };

@Injectable({ providedIn: 'root' })
export class LocationMapService {
  constructor(private sanitizer: DomSanitizer) {}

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

  pinPosition(latitude?: number | null, longitude?: number | null, reportLatitude?: number | null, reportLongitude?: number | null, currentLatitude?: number | null, currentLongitude?: number | null): MapPinPosition | null {
    if ([latitude, longitude, reportLatitude, reportLongitude, currentLatitude, currentLongitude].some((value) => value === undefined || value === null)) return null;
    const latitudes = [reportLatitude!, currentLatitude!];
    const longitudes = [reportLongitude!, currentLongitude!];
    const latitudePadding = Math.max(0.0025, (Math.max(...latitudes) - Math.min(...latitudes)) * 0.35);
    const longitudePadding = Math.max(0.0035, (Math.max(...longitudes) - Math.min(...longitudes)) * 0.35);
    const minLatitude = Math.min(...latitudes) - latitudePadding;
    const maxLatitude = Math.max(...latitudes) + latitudePadding;
    const minLongitude = Math.min(...longitudes) - longitudePadding;
    const maxLongitude = Math.max(...longitudes) + longitudePadding;
    return {
      left: ((longitude! - minLongitude) / (maxLongitude - minLongitude)) * 100,
      top: ((maxLatitude - latitude!) / (maxLatitude - minLatitude)) * 100,
    };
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
