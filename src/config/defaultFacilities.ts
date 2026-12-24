import type { Facility } from '@/types';

/** 2 địa điểm yêu thích mặc định theo đơn vị quản lý EVNSPC (bản miễn phí). */
export const DEFAULT_FACILITIES: Facility[] = [
  {
    id: 'facility-home',
    name: 'Nhà',
    ward: 'Phường Tịnh Biên',
    district: 'Tịnh Biên',
    city: 'An Giang',
    icon: 'home',
    isDefault: true,
    coords: { latitude: 10.5954, longitude: 104.9462 },
    companyId: 'pc-an-giang',
    companyName: 'Công ty Điện lực An Giang',
    unitId: 'ag-tinh-bien',
    unitName: 'Điện lực Tịnh Biên',
    lookupMode: 'unit',
  },
  {
    id: 'facility-parents',
    name: 'Nhà ba mẹ',
    ward: 'Phường Thới Sơn',
    district: 'Thới Sơn',
    city: 'An Giang',
    icon: 'people',
    isDefault: false,
    coords: { latitude: 10.582, longitude: 104.978 },
    companyId: 'pc-an-giang',
    companyName: 'Công ty Điện lực An Giang',
    unitId: 'ag-thoi-son',
    unitName: 'Điện lực Thới Sơn',
    lookupMode: 'unit',
  },
];
