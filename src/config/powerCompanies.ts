import type { Coordinates, PowerCompany, PowerUnit } from '@/types';

/** Cổng CSKH EVNSPC — tra cứu lịch ngừng/giảm cung cấp điện. */
export const EVNSPC_PORTAL_URL = 'https://cskh.evnspc.vn/TraCuu/LichNgungGiamCungCapDien';

/**
 * 8 Công ty Điện lực EVNSPC sau sắp xếp 07/2025.
 * Dùng làm seed offline; `getPowerCompanies()` sẽ ưu tiên proxy nếu có.
 */
export const SEED_POWER_COMPANIES: PowerCompany[] = [
  { id: 'pc-dong-nai', name: 'Công ty Điện lực Đồng Nai', city: 'Đồng Nai' },
  { id: 'pc-lam-dong', name: 'Công ty Điện lực Lâm Đồng', city: 'Lâm Đồng' },
  { id: 'pc-tay-ninh', name: 'Công ty Điện lực Tây Ninh', city: 'Tây Ninh' },
  { id: 'pc-dong-thap', name: 'Công ty Điện lực Đồng Tháp', city: 'Đồng Tháp' },
  { id: 'pc-vinh-long', name: 'Công ty Điện lực Vĩnh Long', city: 'Vĩnh Long' },
  { id: 'pc-can-tho', name: 'Công ty Điện lực TP Cần Thơ', city: 'Cần Thơ' },
  { id: 'pc-an-giang', name: 'Công ty Điện lực An Giang', city: 'An Giang' },
  { id: 'pc-ca-mau', name: 'Công ty Điện lực Cà Mau', city: 'Cà Mau' },
];

function unit(
  companyId: string,
  id: string,
  name: string,
  ward: string,
  city: string,
  coords?: Coordinates,
): PowerUnit {
  return { id, companyId, name, ward, district: ward.replace(/^Phường\s+|^Xã\s+/, ''), city, coords };
}

/** Điện lực trực thuộc — seed đủ dùng cho dropdown phụ thuộc, bổ sung khi proxy trả danh sách động. */
export const SEED_POWER_UNITS: PowerUnit[] = [
  // An Giang (gồm Kiên Giang sau sáp nhập)
  unit('pc-an-giang', 'ag-long-xuyen', 'Điện lực Long Xuyên', 'Phường Long Xuyên', 'An Giang', {
    latitude: 10.386,
    longitude: 105.435,
  }),
  unit('pc-an-giang', 'ag-chau-doc', 'Điện lực Châu Đốc', 'Phường Châu Đốc', 'An Giang', {
    latitude: 10.7051,
    longitude: 105.1172,
  }),
  unit('pc-an-giang', 'ag-tinh-bien', 'Điện lực Tịnh Biên', 'Phường Tịnh Biên', 'An Giang', {
    latitude: 10.5954,
    longitude: 104.9462,
  }),
  unit('pc-an-giang', 'ag-thoi-son', 'Điện lực Thới Sơn', 'Phường Thới Sơn', 'An Giang', {
    latitude: 10.582,
    longitude: 104.978,
  }),
  unit('pc-an-giang', 'ag-tan-chau', 'Điện lực Tân Châu', 'Phường Tân Châu', 'An Giang'),
  unit('pc-an-giang', 'ag-cho-moi', 'Điện lực Chợ Mới', 'Xã Chợ Mới', 'An Giang'),
  unit('pc-an-giang', 'ag-thoai-son', 'Điện lực Thoại Sơn', 'Xã Thoại Sơn', 'An Giang'),
  unit('pc-an-giang', 'ag-chau-phu', 'Điện lực Châu Phú', 'Xã Châu Phú', 'An Giang'),
  unit('pc-an-giang', 'ag-phu-tan', 'Điện lực Phú Tân', 'Xã Phú Tân', 'An Giang'),
  unit('pc-an-giang', 'ag-tri-ton', 'Điện lực Tri Tôn', 'Xã Tri Tôn', 'An Giang'),
  unit('pc-an-giang', 'ag-an-phu', 'Điện lực An Phú', 'Xã An Phú', 'An Giang'),
  unit('pc-an-giang', 'ag-an-chau', 'Điện lực An Châu', 'Xã An Châu', 'An Giang'),
  unit('pc-an-giang', 'ag-rach-gia', 'Điện lực Rạch Giá', 'Phường Rạch Giá', 'An Giang'),
  unit('pc-an-giang', 'ag-ha-tien', 'Điện lực Hà Tiên', 'Phường Hà Tiên', 'An Giang'),
  unit('pc-an-giang', 'ag-phu-quoc', 'Điện lực Phú Quốc', 'Đặc khu Phú Quốc', 'An Giang'),
  unit('pc-an-giang', 'ag-hon-dat', 'Điện lực Hòn Đất', 'Xã Hòn Đất', 'An Giang'),
  unit('pc-an-giang', 'ag-kien-luong', 'Điện lực Kiên Lương', 'Xã Kiên Lương', 'An Giang'),
  unit('pc-an-giang', 'ag-chau-thanh-kg', 'Điện lực Châu Thành', 'Xã Châu Thành', 'An Giang'),
  unit('pc-an-giang', 'ag-tan-hiep', 'Điện lực Tân Hiệp', 'Xã Tân Hiệp', 'An Giang'),
  unit('pc-an-giang', 'ag-giong-rieng', 'Điện lực Giồng Riềng', 'Xã Giồng Riềng', 'An Giang'),
  unit('pc-an-giang', 'ag-go-quao', 'Điện lực Gò Quao', 'Xã Gò Quao', 'An Giang'),
  unit('pc-an-giang', 'ag-an-bien', 'Điện lực An Biên', 'Xã An Biên', 'An Giang'),
  unit('pc-an-giang', 'ag-an-minh', 'Điện lực An Minh', 'Xã An Minh', 'An Giang'),
  unit('pc-an-giang', 'ag-vinh-thuan', 'Điện lực Vĩnh Thuận', 'Xã Vĩnh Thuận', 'An Giang'),
  unit('pc-an-giang', 'ag-u-minh-thuong', 'Điện lực U Minh Thượng', 'Xã U Minh Thượng', 'An Giang'),
  unit('pc-an-giang', 'ag-giang-thanh', 'Điện lực Giang Thành', 'Xã Giang Thành', 'An Giang'),

  // TP Cần Thơ (gồm Sóc Trăng, Hậu Giang)
  unit('pc-can-tho', 'ct-ninh-kieu', 'Điện lực Ninh Kiều', 'Phường Ninh Kiều', 'Cần Thơ', {
    latitude: 10.0342,
    longitude: 105.788,
  }),
  unit('pc-can-tho', 'ct-binh-thuy', 'Điện lực Bình Thủy', 'Phường Bình Thủy', 'Cần Thơ', {
    latitude: 10.0674,
    longitude: 105.7392,
  }),
  unit('pc-can-tho', 'ct-cai-rang', 'Điện lực Cái Răng', 'Phường Cái Răng', 'Cần Thơ', {
    latitude: 10.0106,
    longitude: 105.7512,
  }),
  unit('pc-can-tho', 'ct-o-mon', 'Điện lực Ô Môn', 'Phường Ô Môn', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-thot-not', 'Điện lực Thốt Nốt', 'Phường Thốt Nốt', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-phong-dien', 'Điện lực Phong Điền', 'Xã Phong Điền', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-co-do', 'Điện lực Cờ Đỏ', 'Xã Cờ Đỏ', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-thoi-lai', 'Điện lực Thới Lai', 'Xã Thới Lai', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-chau-thanh', 'Điện lực Châu Thành', 'Xã Châu Thành', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-soc-trang', 'Điện lực Sóc Trăng', 'Phường Sóc Trăng', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-nga-bay', 'Điện lực Ngã Bảy', 'Phường Ngã Bảy', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-vi-thuy', 'Điện lực Vị Thủy', 'Xã Vị Thủy', 'Cần Thơ'),
  unit('pc-can-tho', 'ct-long-my', 'Điện lực Long Mỹ', 'Phường Long Mỹ', 'Cần Thơ'),

  // Đồng Nai
  unit('pc-dong-nai', 'dn-bien-hoa', 'Điện lực Biên Hòa', 'Phường Biên Hòa', 'Đồng Nai'),
  unit('pc-dong-nai', 'dn-long-khanh', 'Điện lực Long Khánh', 'Phường Long Khánh', 'Đồng Nai'),
  unit('pc-dong-nai', 'dn-long-thanh', 'Điện lực Long Thành', 'Xã Long Thành', 'Đồng Nai'),
  unit('pc-dong-nai', 'dn-nhon-trach', 'Điện lực Nhơn Trạch', 'Xã Nhơn Trạch', 'Đồng Nai'),
  unit('pc-dong-nai', 'dn-trang-bom', 'Điện lực Trảng Bom', 'Xã Trảng Bom', 'Đồng Nai'),
  unit('pc-dong-nai', 'dn-dong-xoai', 'Điện lực Đồng Xoài', 'Phường Đồng Xoài', 'Đồng Nai'),
  unit('pc-dong-nai', 'dn-binh-long', 'Điện lực Bình Long', 'Phường Bình Long', 'Đồng Nai'),
  unit('pc-dong-nai', 'dn-phuoc-long', 'Điện lực Phước Long', 'Phường Phước Long', 'Đồng Nai'),

  // Lâm Đồng
  unit('pc-lam-dong', 'ld-da-lat', 'Điện lực Đà Lạt', 'Phường Xuân Hương - Đà Lạt', 'Lâm Đồng'),
  unit('pc-lam-dong', 'ld-bao-loc', 'Điện lực Bảo Lộc', 'Phường Bảo Lộc', 'Lâm Đồng'),
  unit('pc-lam-dong', 'ld-duc-trong', 'Điện lực Đức Trọng', 'Xã Đức Trọng', 'Lâm Đồng'),
  unit('pc-lam-dong', 'ld-di-linh', 'Điện lực Di Linh', 'Xã Di Linh', 'Lâm Đồng'),
  unit('pc-lam-dong', 'ld-phan-thiet', 'Điện lực Phan Thiết', 'Phường Phan Thiết', 'Lâm Đồng'),
  unit('pc-lam-dong', 'ld-la-gi', 'Điện lực La Gi', 'Phường La Gi', 'Lâm Đồng'),
  unit('pc-lam-dong', 'ld-gia-nghia', 'Điện lực Gia Nghĩa', 'Phường Gia Nghĩa', 'Lâm Đồng'),
  unit('pc-lam-dong', 'ld-dak-mil', 'Điện lực Đắk Mil', 'Xã Đắk Mil', 'Lâm Đồng'),

  // Tây Ninh
  unit('pc-tay-ninh', 'tn-tay-ninh', 'Điện lực Tây Ninh', 'Phường Tây Ninh', 'Tây Ninh'),
  unit('pc-tay-ninh', 'tn-trang-bang', 'Điện lực Trảng Bàng', 'Phường Trảng Bàng', 'Tây Ninh'),
  unit('pc-tay-ninh', 'tn-hoa-thanh', 'Điện lực Hòa Thành', 'Phường Hòa Thành', 'Tây Ninh'),
  unit('pc-tay-ninh', 'tn-go-dau', 'Điện lực Gò Dầu', 'Xã Gò Dầu', 'Tây Ninh'),
  unit('pc-tay-ninh', 'tn-tan-an', 'Điện lực Tân An', 'Phường Tân An', 'Tây Ninh'),
  unit('pc-tay-ninh', 'tn-kien-tuong', 'Điện lực Kiến Tường', 'Phường Kiến Tường', 'Tây Ninh'),
  unit('pc-tay-ninh', 'tn-ben-luc', 'Điện lực Bến Lức', 'Xã Bến Lức', 'Tây Ninh'),
  unit('pc-tay-ninh', 'tn-duc-hoa', 'Điện lực Đức Hòa', 'Xã Đức Hòa', 'Tây Ninh'),

  // Đồng Tháp
  unit('pc-dong-thap', 'dt-cao-lanh', 'Điện lực Cao Lãnh', 'Phường Cao Lãnh', 'Đồng Tháp'),
  unit('pc-dong-thap', 'dt-sa-dec', 'Điện lực Sa Đéc', 'Phường Sa Đéc', 'Đồng Tháp'),
  unit('pc-dong-thap', 'dt-hong-ngu', 'Điện lực Hồng Ngự', 'Phường Hồng Ngự', 'Đồng Tháp'),
  unit('pc-dong-thap', 'dt-thap-muoi', 'Điện lực Tháp Mười', 'Xã Tháp Mười', 'Đồng Tháp'),
  unit('pc-dong-thap', 'dt-my-tho', 'Điện lực Mỹ Tho', 'Phường Mỹ Tho', 'Đồng Tháp'),
  unit('pc-dong-thap', 'dt-go-cong', 'Điện lực Gò Công', 'Phường Gò Công', 'Đồng Tháp'),
  unit('pc-dong-thap', 'dt-cai-lay', 'Điện lực Cai Lậy', 'Phường Cai Lậy', 'Đồng Tháp'),
  unit('pc-dong-thap', 'dt-chau-thanh', 'Điện lực Châu Thành', 'Xã Châu Thành', 'Đồng Tháp'),

  // Vĩnh Long
  unit('pc-vinh-long', 'vl-vinh-long', 'Điện lực Vĩnh Long', 'Phường Vĩnh Long', 'Vĩnh Long'),
  unit('pc-vinh-long', 'vl-binh-minh', 'Điện lực Bình Minh', 'Phường Bình Minh', 'Vĩnh Long'),
  unit('pc-vinh-long', 'vl-long-ho', 'Điện lực Long Hồ', 'Xã Long Hồ', 'Vĩnh Long'),
  unit('pc-vinh-long', 'vl-tra-vinh', 'Điện lực Trà Vinh', 'Phường Trà Vinh', 'Vĩnh Long'),
  unit('pc-vinh-long', 'vl-duyen-hai', 'Điện lực Duyên Hải', 'Phường Duyên Hải', 'Vĩnh Long'),
  unit('pc-vinh-long', 'vl-ben-tre', 'Điện lực Bến Tre', 'Phường Bến Tre', 'Vĩnh Long'),
  unit('pc-vinh-long', 'vl-ba-tri', 'Điện lực Ba Tri', 'Xã Ba Tri', 'Vĩnh Long'),
  unit('pc-vinh-long', 'vl-mo-cay', 'Điện lực Mỏ Cày', 'Xã Mỏ Cày', 'Vĩnh Long'),

  // Cà Mau
  unit('pc-ca-mau', 'cm-ca-mau', 'Điện lực Cà Mau', 'Phường Tân Thành', 'Cà Mau'),
  unit('pc-ca-mau', 'cm-nam-can', 'Điện lực Năm Căn', 'Xã Năm Căn', 'Cà Mau'),
  unit('pc-ca-mau', 'cm-dam-doi', 'Điện lực Đầm Dơi', 'Xã Đầm Dơi', 'Cà Mau'),
  unit('pc-ca-mau', 'cm-cai-nuoc', 'Điện lực Cái Nước', 'Xã Cái Nước', 'Cà Mau'),
  unit('pc-ca-mau', 'cm-u-minh', 'Điện lực U Minh', 'Xã U Minh', 'Cà Mau'),
  unit('pc-ca-mau', 'cm-bac-lieu', 'Điện lực Bạc Liêu', 'Phường Bạc Liêu', 'Cà Mau'),
  unit('pc-ca-mau', 'cm-gia-rai', 'Điện lực Giá Rai', 'Phường Giá Rai', 'Cà Mau'),
  unit('pc-ca-mau', 'cm-hong-dan', 'Điện lực Hồng Dân', 'Xã Hồng Dân', 'Cà Mau'),
];

export function seedUnitsByCompany(companyId: string): PowerUnit[] {
  return SEED_POWER_UNITS.filter((item) => item.companyId === companyId);
}

export function findSeedCompany(companyId: string): PowerCompany | undefined {
  return SEED_POWER_COMPANIES.find((item) => item.id === companyId);
}

export function findSeedUnit(unitId: string): PowerUnit | undefined {
  return SEED_POWER_UNITS.find((item) => item.id === unitId);
}
