/** Chuẩn hóa chuỗi để so khớp đơn vị điện lực: bỏ dấu, viết thường, bỏ ký tự thừa. */
export function normalizeUnitKey(value?: string | null): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/cong ty dien luc/g, ' ')
    .replace(/dien luc/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function unitKeysMatch(a?: string | null, b?: string | null): boolean {
  const left = normalizeUnitKey(a);
  const right = normalizeUnitKey(b);
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
}
