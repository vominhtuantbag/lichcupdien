/** Định dạng nhãn ngày/giờ/gió cho màn hình Chi tiết Thời tiết. */

const WEEKDAY_SHORT = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'] as const;

export function bangkokParts(date = new Date()): {
  year: string;
  month: string;
  day: string;
  hour: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00';
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
  };
}

export function bangkokHourStamp(date = new Date()): string {
  const parts = bangkokParts(date);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:00`;
}

export function bangkokIsoDate(date = new Date()): string {
  const parts = bangkokParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function hourLabelFromStamp(stamp: string): string {
  const hour = stamp.slice(11, 13);
  return `${hour}:00`;
}

export function parseIsoDateLocal(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function dailyWeekdayLabel(iso: string, todayIso: string, tomorrowIso: string): string {
  if (iso === todayIso) return 'Hôm nay';
  if (iso === tomorrowIso) return 'Ngày mai';
  return WEEKDAY_SHORT[parseIsoDateLocal(iso).getDay()];
}

export function dailyDateLabel(iso: string): string {
  const date = parseIsoDateLocal(iso);
  return `THG ${date.getMonth() + 1} ${date.getDate()}`;
}

export function addIsoDays(iso: string, days: number): string {
  const date = parseIsoDateLocal(iso);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMm(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export function windRangeLabel(speedMax: number, gustMax: number): string {
  const low = Math.round(Math.min(speedMax, gustMax));
  const high = Math.round(Math.max(speedMax, gustMax));
  if (low === high) return `${high} km/h`;
  return `${low} - ${high} km/h`;
}
