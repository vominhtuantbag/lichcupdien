import { convertSolar2Lunar } from '@/services/lunarCalendar';
import { toIsoDate } from '@/utils/date';
import type { HolidayItem } from '@/types';

interface FixedHoliday {
  month: number;
  day: number;
  name: string;
}

const SOLAR_HOLIDAYS: FixedHoliday[] = [
  { month: 1, day: 1, name: 'Tết Dương lịch' },
  { month: 4, day: 30, name: 'Ngày Giải phóng miền Nam' },
  { month: 5, day: 1, name: 'Ngày Quốc tế Lao động' },
  { month: 9, day: 2, name: 'Quốc khánh' },
  { month: 12, day: 24, name: 'Đêm Giáng sinh' },
  { month: 12, day: 25, name: 'Lễ Giáng sinh' },
  { month: 12, day: 31, name: 'Đêm giao thừa' },
];

function findSolarDateOfLunar(year: number, lunarMonth: number, lunarDay: number): Date | null {
  const start = new Date(year, 0, 1);
  for (let i = 0; i < 370; i += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    if (date.getFullYear() !== year && date.getMonth() > 1) break;
    const lunar = convertSolar2Lunar(date.getDate(), date.getMonth() + 1, date.getFullYear());
    if (!lunar.leap && lunar.month === lunarMonth && lunar.day === lunarDay) {
      return date;
    }
  }
  return null;
}

/** Danh sách ngày lễ Việt Nam dự phòng khi Google Calendar API không dùng được. */
export function getFallbackHolidays(year: number): HolidayItem[] {
  const items: HolidayItem[] = SOLAR_HOLIDAYS.map((item) => ({
    date: `${year}-${String(item.month).padStart(2, '0')}-${String(item.day).padStart(2, '0')}`,
    name: item.name,
    source: 'fallback' as const,
  }));

  const tet = findSolarDateOfLunar(year, 1, 1);
  if (tet) {
    for (let offset = -1; offset <= 3; offset += 1) {
      const date = new Date(tet);
      date.setDate(tet.getDate() + offset);
      items.push({
        date: toIsoDate(date),
        name: offset === 0 ? 'Tết Nguyên Đán' : 'Nghỉ Tết Nguyên Đán',
        source: 'fallback',
      });
    }
  }

  const hungKings = findSolarDateOfLunar(year, 3, 10);
  if (hungKings) {
    items.push({
      date: toIsoDate(hungKings),
      name: 'Giỗ Tổ Hùng Vương',
      source: 'fallback',
    });
  }

  const vesak = findSolarDateOfLunar(year, 4, 15);
  if (vesak) {
    items.push({
      date: toIsoDate(vesak),
      name: 'Lễ Phật Đản',
      source: 'fallback',
    });
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export function filterHolidaysInMonth(items: HolidayItem[], year: number, month: number): HolidayItem[] {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return items.filter((item) => item.date.startsWith(prefix));
}
