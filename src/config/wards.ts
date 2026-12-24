import type { Coordinates } from '@/types';

export interface WardOption {
  ward: string;
  district: string;
  city: string;
  coords: Coordinates;
}

/** Danh sách phường/xã dùng cho chọn tay (Web fallback) và quản lý cơ sở. */
export const WARD_OPTIONS: WardOption[] = [
  {
    ward: 'Phường Tịnh Biên',
    district: 'Tịnh Biên',
    city: 'An Giang',
    coords: { latitude: 10.5954, longitude: 104.9462 },
  },
  {
    ward: 'Phường Thới Sơn',
    district: 'Thới Sơn',
    city: 'An Giang',
    coords: { latitude: 10.582, longitude: 104.978 },
  },
  {
    ward: 'Phường Châu Đốc',
    district: 'Châu Đốc',
    city: 'An Giang',
    coords: { latitude: 10.7051, longitude: 105.1172 },
  },
  {
    ward: 'Phường Ninh Kiều',
    district: 'Ninh Kiều',
    city: 'Cần Thơ',
    coords: { latitude: 10.0342, longitude: 105.788 },
  },
  {
    ward: 'Phường Cái Răng',
    district: 'Cái Răng',
    city: 'Cần Thơ',
    coords: { latitude: 10.0106, longitude: 105.7512 },
  },
  {
    ward: 'Phường Bình Thủy',
    district: 'Bình Thủy',
    city: 'Cần Thơ',
    coords: { latitude: 10.0674, longitude: 105.7392 },
  },
  {
    ward: 'Phường Long Xuyên',
    district: 'Long Xuyên',
    city: 'An Giang',
    coords: { latitude: 10.386, longitude: 105.435 },
  },
];

export const FALLBACK_LOCATION = WARD_OPTIONS[0];
