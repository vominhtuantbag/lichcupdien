/**
 * GPS + reverse geocoding để lấy cấp xã/phường.
 * - Native: expo-location
 * - Web: Geolocation của trình duyệt; reverse geocode qua Nominatim (OSM)
 * - Fallback: chọn tay từ danh sách phường khi từ chối quyền hoặc không có GPS
 */
import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { FALLBACK_LOCATION, WARD_OPTIONS } from '@/config/wards';
import type { Coordinates, UserLocation } from '@/types';
import { extractWardName, type ParsedAddressInput } from '@/utils/locationParser';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

function wardLabel(address: string | ParsedAddressInput, fallback?: string): string {
  const parsed = extractWardName(address);
  if (parsed && parsed !== 'Chưa xác định vị trí') return parsed;
  return fallback ? extractWardName(fallback) : parsed;
}

function nearestWard(coords: Coordinates) {
  let best = WARD_OPTIONS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const option of WARD_OPTIONS) {
    const dLat = option.coords.latitude - coords.latitude;
    const dLon = option.coords.longitude - coords.longitude;
    const dist = dLat * dLat + dLon * dLon;
    if (dist < bestDist) {
      best = option;
      bestDist = dist;
    }
  }
  return best;
}

async function reverseGeocodeWeb(coords: Coordinates): Promise<UserLocation | null> {
  try {
    const url =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.latitude}` +
      `&lon=${coords.longitude}&accept-language=vi`;
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      address?: Record<string, string>;
      display_name?: string;
    };
    const address = json.address ?? {};
    const ward = wardLabel(
      { ...address, display_name: json.display_name, address },
      nearestWard(coords).ward,
    );
    const city = address.city || address.state || address.county;
    return {
      ward,
      district: address.county || address.city_district,
      city,
      displayName: ward,
      coords,
      source: 'gps',
    };
  } catch {
    return null;
  }
}

async function reverseGeocodeNative(coords: Coordinates): Promise<UserLocation | null> {
  try {
    const results = await Location.reverseGeocodeAsync(coords);
    const first = results[0];
    if (!first) return null;
    const ward = wardLabel(
      {
        formattedAddress: first.formattedAddress,
        name: first.name,
        street: first.street,
        streetNumber: first.streetNumber,
        district: first.district,
        subregion: first.subregion,
        city: first.city,
        region: first.region,
      },
      nearestWard(coords).ward,
    );
    const city = first.city || first.region || undefined;
    return {
      ward,
      district: first.subregion || first.district || undefined,
      city,
      displayName: ward,
      coords,
      source: 'gps',
    };
  } catch {
    return null;
  }
}

export async function getPermissionState(): Promise<PermissionState> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    if (current.granted) return 'granted';
    if (current.status === 'denied' || current.canAskAgain === false) return 'denied';
    return 'undetermined';
  } catch {
    return Platform.OS === 'web' ? 'undetermined' : 'denied';
  }
}

export async function isGpsEnabled(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      return typeof navigator !== 'undefined' && !!navigator.geolocation;
    }
    return await Location.hasServicesEnabledAsync();
  } catch {
    return false;
  }
}

export async function requestLocationPermission(): Promise<PermissionState> {
  try {
    const result = await Location.requestForegroundPermissionsAsync();
    if (result.granted) return 'granted';
    return result.status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'denied';
  }
}

export async function getCurrentUserLocation(): Promise<UserLocation> {
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const coords: Coordinates = {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  };

  const geocoded =
    Platform.OS === 'web' ? await reverseGeocodeWeb(coords) : await reverseGeocodeNative(coords);

  if (geocoded) return geocoded;

  const nearest = nearestWard(coords);
  return {
    ward: nearest.ward,
    district: nearest.district,
    city: nearest.city,
    displayName: extractWardName(nearest.ward),
    coords,
    source: 'gps',
  };
}

export function locationFromWard(wardName: string, source: UserLocation['source'] = 'manual'): UserLocation {
  const found = WARD_OPTIONS.find((item) => item.ward === wardName) ?? FALLBACK_LOCATION;
  return {
    ward: found.ward,
    district: found.district,
    city: found.city,
    displayName: extractWardName(found.ward),
    coords: found.coords,
    source,
  };
}

export function getFallbackLocation(): UserLocation {
  return locationFromWard(FALLBACK_LOCATION.ward, 'fallback');
}
