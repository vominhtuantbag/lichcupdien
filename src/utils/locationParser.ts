/**
 * Chuẩn hóa địa chỉ GPS về cấp xã / phường / thị trấn.
 * Bỏ các cấp nhỏ hơn: khóm, ấp, tổ, số nhà, đường.
 */

export interface ParsedAddressInput {
  display_name?: string | null;
  displayName?: string | null;
  formattedAddress?: string | null;
  name?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
  suburb?: string | null;
  quarter?: string | null;
  neighbourhood?: string | null;
  village?: string | null;
  hamlet?: string | null;
  town?: string | null;
  city_district?: string | null;
  county?: string | null;
  state?: string | null;
  ward?: string | null;
  address?: Record<string, string | undefined> | null;
}

const WARD_PREFIX = /^(phường|xã|thị trấn|đặc khu)\s+/i;
const SMALL_PREFIX = /^(khóm|ấp|tổ|số|đường|hẻm|ngõ|khu phố|thôn|bản|kp\.?)\b/i;
const COORD_LIKE = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/;

function clean(value?: string | null): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function canonicalizeWard(value: string): string {
  const text = clean(value).replace(/^(tỉnh|thành phố|tp\.?)\s+/i, '');
  const match = text.match(/^(phường|xã|thị trấn|đặc khu)\s+(.+)$/i);
  if (!match) return text;
  const prefix = match[1].toLowerCase();
  const name = match[2].trim();
  if (prefix === 'phường') return `Phường ${name}`;
  if (prefix === 'xã') return `Xã ${name}`;
  if (prefix === 'thị trấn') return `Thị trấn ${name}`;
  return `Đặc khu ${name}`;
}

function isUsableFallback(value: string): boolean {
  if (!value) return false;
  if (SMALL_PREFIX.test(value)) return false;
  if (COORD_LIKE.test(value)) return false;
  if (/^(việt nam|vietnam)$/i.test(value)) return false;
  return true;
}

function collectParts(address: string | ParsedAddressInput | null | undefined): string[] {
  if (!address) return [];
  if (typeof address === 'string') {
    return address
      .split(',')
      .map((part) => clean(part))
      .filter(Boolean);
  }

  const nested = address.address ?? {};
  const raw = [
    address.display_name,
    address.displayName,
    address.formattedAddress,
    address.ward,
    nested.suburb,
    nested.quarter,
    nested.village,
    nested.town,
    nested.city_district,
    nested.neighbourhood,
    nested.hamlet,
    address.suburb,
    address.quarter,
    address.village,
    address.town,
    address.city_district,
    address.district,
    address.neighbourhood,
    address.hamlet,
    address.name,
    address.street,
    address.subregion,
    address.county,
    nested.county,
    nested.city,
    address.city,
    address.region,
    address.state,
    nested.state,
  ];

  const parts: string[] = [];
  for (const item of raw) {
    const text = clean(item);
    if (!text) continue;
    if (text.includes(',')) {
      parts.push(...text.split(',').map((part) => clean(part)).filter(Boolean));
    } else {
      parts.push(text);
    }
  }
  return parts;
}

function findWard(parts: string[]): string | undefined {
  for (const part of parts) {
    if (SMALL_PREFIX.test(part)) continue;
    if (WARD_PREFIX.test(part)) return canonicalizeWard(part);
  }
  const joined = parts.join(', ');
  const match = joined.match(/(?:^|,\s*)((?:Phường|Xã|Thị trấn|Đặc khu)\s+[^,]+)/i);
  return match ? canonicalizeWard(match[1]) : undefined;
}

function findFallback(parts: string[], address?: ParsedAddressInput | string | null): string {
  const preferred =
    typeof address === 'object' && address
      ? [
          address.city_district,
          address.district,
          address.subregion,
          address.county,
          address.city,
          address.town,
          address.region,
          address.state,
          address.address?.county,
          address.address?.city,
          address.address?.state,
        ]
      : [];

  for (const item of preferred) {
    const text = clean(item).replace(/^(tỉnh|thành phố|tp\.?|huyện|quận|thị xã)\s+/i, '');
    if (isUsableFallback(text) && !WARD_PREFIX.test(text)) {
      if (/^(huyện|quận|thị xã)\s+/i.test(clean(item))) return clean(item);
      return text;
    }
  }

  for (const part of parts) {
    if (!isUsableFallback(part)) continue;
    if (WARD_PREFIX.test(part)) return canonicalizeWard(part);
    return part.replace(/^(tỉnh|thành phố|tp\.?)\s+/i, '');
  }

  return 'Chưa xác định vị trí';
}

/** Lấy tên cấp xã/phường từ chuỗi hoặc object reverse-geocode. */
export function extractWardName(address: string | ParsedAddressInput | null | undefined): string {
  const parts = collectParts(address);
  return findWard(parts) ?? findFallback(parts, address);
}
