import type { WeekDay } from '@/types';

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
const WEEKDAY_LABELS_MON_FIRST = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const WEEKDAY_FULL_LABELS = [
  'Chủ nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Ngày hiện tại theo Asia/Ho_Chi_Minh, dạng YYYY-MM-DD. */
export function hoChiMinhIsoDate(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatSolar(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function formatLunar(day: number, month: number, year: number): string {
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Tuần hiện hành theo lịch Việt Nam: Thứ 2 → Chủ nhật. */
export function getCurrentWeekDays(now = new Date()): WeekDay[] {
  const today = startOfDay(now);
  const jsDay = today.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);

  return WEEKDAY_LABELS_MON_FIRST.map((label, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return {
      key: label,
      label,
      date,
      isoDate: toIsoDate(date),
      isToday: toIsoDate(date) === toIsoDate(today),
    };
  });
}

export function weekdayLabel(date: Date): string {
  return WEEKDAY_LABELS[date.getDay()];
}

export function weekdayFullLabel(date: Date): string {
  return WEEKDAY_FULL_LABELS[date.getDay()];
}

export function isSameMonth(isoDate: string, now = new Date()): boolean {
  const date = parseIsoDate(isoDate);
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
}
