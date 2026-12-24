/**
 * Danh mục Công ty / Điện lực EVNSPC.
 * Mã PB* lấy từ cổng CSKH; alias seed (`pc-an-giang`, `ag-tinh-bien`) để app cũ vẫn khớp.
 */

export const COMPANIES = [
  { id: 'pc-dong-nai', code: 'PB01', name: 'Công ty Điện lực Đồng Nai', city: 'Đồng Nai' },
  { id: 'pc-lam-dong', code: 'PB03', name: 'Công ty Điện lực Lâm Đồng', city: 'Lâm Đồng' },
  { id: 'pc-tay-ninh', code: 'PB05', name: 'Công ty Điện lực Tây Ninh', city: 'Tây Ninh' },
  { id: 'pc-dong-thap', code: 'PB07', name: 'Công ty Điện lực Đồng Tháp', city: 'Đồng Tháp' },
  { id: 'pc-vinh-long', code: 'PB10', name: 'Công ty Điện lực Vĩnh Long', city: 'Vĩnh Long' },
  { id: 'pc-can-tho', code: 'PB11', name: 'Công ty Điện lực TP Cần Thơ', city: 'Cần Thơ' },
  { id: 'pc-an-giang', code: 'PB12', name: 'Công ty Điện lực An Giang', city: 'An Giang' },
  { id: 'pc-ca-mau', code: 'PB14', name: 'Công ty Điện lực Cà Mau', city: 'Cà Mau' },
];

/** Alias seed → mã EVNSPC. Thới Sơn thuộc Điện lực Tịnh Biên trên cổng CSKH. */
export const UNIT_ALIASES = {
  'ag-long-xuyen': 'PB1201',
  'ag-an-chau': 'PB1202',
  'ag-cho-moi': 'PB1203',
  'ag-chau-doc': 'PB1204',
  'ag-tan-chau': 'PB1205',
  'ag-thoai-son': 'PB1206',
  'ag-chau-phu': 'PB1207',
  'ag-phu-tan': 'PB1208',
  'ag-tri-ton': 'PB1209',
  'ag-tinh-bien': 'PB1210',
  'ag-thoi-son': 'PB1210',
  'ag-an-phu': 'PB1212',
  'ag-rach-gia': 'PB1301',
  'ag-chau-thanh-kg': 'PB1302',
  'ag-tan-hiep': 'PB1303',
  'ag-ha-tien': 'PB1304',
  'ag-hon-dat': 'PB1305',
  'ag-an-minh': 'PB1306',
  'ag-phu-quoc': 'PB1307',
  'ag-an-bien': 'PB1308',
  'ag-vinh-thuan': 'PB1309',
  'ag-giong-rieng': 'PB1310',
  'ag-go-quao': 'PB1311',
  'ag-kien-luong': 'PB1312',
  'ag-u-minh-thuong': 'PB1313',
  'ag-giang-thanh': 'PB1315',
  'ct-ninh-kieu': 'PB1101',
  'ct-cai-rang': 'PB1102',
  'ct-o-mon': 'PB1103',
  'ct-thot-not': 'PB1104',
  'ct-binh-thuy': 'PB1105',
  'ct-phong-dien': 'PB1107',
  'ct-thoi-lai': 'PB1108',
  'ct-co-do': 'PB1109',
  'ct-soc-trang': 'PB1701',
  'ct-nga-bay': 'PB2003',
  'ct-vi-thuy': 'PB2007',
  'ct-long-my': 'PB2004',
  'ct-chau-thanh': 'PB2005',
  'dn-dong-xoai': 'PB0101',
  'dn-phuoc-long': 'PB0102',
  'dn-binh-long': 'PB0106',
  'dn-long-khanh': 'PK0400',
  'dn-long-thanh': 'PK0700',
  'dn-nhon-trach': 'PK0800',
  'dn-trang-bom': 'PK1000',
  'dn-bien-hoa': 'PK0100',
  'ld-phan-thiet': 'PB0201',
  'ld-la-gi': 'PB0205',
  'ld-da-lat': 'PB0301',
  'ld-bao-loc': 'PB0302',
  'ld-di-linh': 'PB0304',
  'ld-duc-trong': 'PB0305',
  'ld-gia-nghia': 'PC13FF',
  'ld-dak-mil': 'PC13DD',
  'tn-trang-bang': 'PB0503',
  'tn-hoa-thanh': 'PB0508',
  'tn-go-dau': 'PB0502',
  'tn-tay-ninh': 'PB0501',
  'tn-tan-an': 'PB0601',
  'tn-kien-tuong': 'PB0605',
  'tn-ben-luc': 'PB0606',
  'tn-duc-hoa': 'PB0603',
  'dt-cao-lanh': 'PB0701',
  'dt-sa-dec': 'PB0702',
  'dt-thap-muoi': 'PB0707',
  'dt-hong-ngu': 'PB0712',
  'dt-my-tho': 'PB0801',
  'dt-go-cong': 'PB0803',
  'dt-cai-lay': 'PB0805',
  'dt-chau-thanh': 'PB0808',
  'vl-ben-tre': 'PB0901',
  'vl-ba-tri': 'PB0902',
  'vl-mo-cay': 'PB0903',
  'vl-long-ho': 'PB1006',
  'vl-tra-vinh': 'PB1601',
  'vl-duyen-hai': 'PB1606',
  'vl-vinh-long': 'PB1001',
  'cm-ca-mau': 'PB1401',
  'cm-cai-nuoc': 'PB1402',
  'cm-nam-can': 'PB1403',
  'cm-u-minh': 'PB1405',
  'cm-dam-doi': 'PB1406',
  'cm-bac-lieu': 'PB1901',
  'cm-gia-rai': 'PB1902',
  'cm-hong-dan': 'PB1905',
};

export function normalizeKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/cong ty dien luc/g, '')
    .replace(/dien luc/g, '')
    .replace(/phuong|xa|dac khu/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function findCompany(query) {
  const raw = String(query ?? '').trim();
  if (!raw) return null;
  const key = normalizeKey(raw);
  return (
    COMPANIES.find((item) => item.id === raw || item.code === raw) ||
    COMPANIES.find((item) => normalizeKey(item.name) === key || normalizeKey(item.city) === key) ||
    COMPANIES.find((item) => normalizeKey(item.name).includes(key) || key.includes(normalizeKey(item.city)))
  );
}

export function resolveUnitCode(unitQuery, units) {
  const raw = String(unitQuery ?? '').trim();
  if (!raw) return null;
  if (UNIT_ALIASES[raw]) return UNIT_ALIASES[raw];
  const exact = units.find((item) => item.id === raw || item.code === raw);
  if (exact) return exact.code || exact.id;
  const key = normalizeKey(raw);
  const byName = units.find((item) => normalizeKey(item.name) === key);
  if (byName) return byName.code || byName.id;
  const slug = normalizeKey(raw.replace(/^[a-z]{2}-/i, '').replace(/-/g, ' '));
  const bySlug = slug
    ? units.find((item) => normalizeKey(item.name) === slug || normalizeKey(item.name).includes(slug))
    : null;
  if (bySlug) return bySlug.code || bySlug.id;
  const partial = units.find(
    (item) => normalizeKey(item.name).includes(key) || key.includes(normalizeKey(item.name)),
  );
  return partial ? partial.code || partial.id : null;
}

export function wardFromUnitName(name) {
  const cleaned = String(name ?? '')
    .replace(/^ĐIỆN LỰC\s+/i, '')
    .replace(/^Điện lực\s+/i, '')
    .trim();
  return cleaned ? `Phường ${cleaned}` : name;
}
