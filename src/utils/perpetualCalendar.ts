/**
 * Lịch vạn niên offline: âm lịch, can chi, tiết khí, hoàng đạo.
 * Không gọi API ngoài. Múi giờ Asia/Ho_Chi_Minh (UTC+7).
 */
import {
  CAN,
  CHI,
  convertSolar2Lunar,
  getCanChiDay,
  getCanChiYear,
  getDayCanIndex,
  getDayChiIndex,
  getSunLongitudeDeg,
} from '@/services/lunarCalendar';
import type { LunarDate } from '@/types';
import { pad2, weekdayFullLabel } from '@/utils/date';

export type DayQuality = 'hoangdao' | 'hacdao' | 'binhthuong';

export interface HourSlot {
  chi: string;
  range: string;
  label: string;
  lucky: boolean;
}

export interface PerpetualDayInfo {
  solarDay: number;
  solarMonth: number;
  solarYear: number;
  weekday: string;
  lunar: LunarDate;
  lunarLabel: string;
  canChiDay: string;
  canChiMonth: string;
  canChiYear: string;
  solarTerm: string;
  quality: DayQuality;
  qualityLabel: string;
  luckyHours: HourSlot[];
  unluckyHours: HourSlot[];
  joyDirection: string;
  wealthDirection: string;
  shouldDo: string;
  shouldAvoid: string;
}

const HOUR_RANGES = [
  '23h-1h',
  '1h-3h',
  '3h-5h',
  '5h-7h',
  '7h-9h',
  '9h-11h',
  '11h-13h',
  '13h-15h',
  '15h-17h',
  '17h-19h',
  '19h-21h',
  '21h-23h',
] as const;

/** Giờ hoàng đạo theo chi ngày; cặp xung chiếu dùng chung một bộ. */
const LUCKY_HOURS_BY_CHI: number[][] = [
  [0, 1, 3, 6, 8, 9],
  [2, 3, 5, 8, 10, 11],
  [0, 1, 4, 5, 7, 10],
  [0, 2, 3, 6, 7, 9],
  [2, 4, 5, 8, 9, 11],
  [1, 4, 6, 7, 10, 11],
  [0, 1, 3, 6, 8, 9],
  [2, 3, 5, 8, 10, 11],
  [0, 1, 4, 5, 7, 10],
  [0, 2, 3, 6, 7, 9],
  [2, 4, 5, 8, 9, 11],
  [1, 4, 6, 7, 10, 11],
];

const SOLAR_TERMS = [
  'Xuân phân',
  'Thanh minh',
  'Cốc vũ',
  'Lập hạ',
  'Tiểu mãn',
  'Mang chủng',
  'Hạ chí',
  'Tiểu thử',
  'Đại thử',
  'Lập thu',
  'Xử thử',
  'Bạch lộ',
  'Thu phân',
  'Hàn lộ',
  'Sương giáng',
  'Lập đông',
  'Tiểu tuyết',
  'Đại tuyết',
  'Đông chí',
  'Tiểu hàn',
  'Đại hàn',
  'Lập xuân',
  'Vũ thủy',
  'Kinh trập',
] as const;

const DAY_GODS = [
  'Thanh Long',
  'Minh Đường',
  'Thiên Hình',
  'Chu Tước',
  'Kim Quỹ',
  'Kim Đường',
  'Bạch Hổ',
  'Ngọc Đường',
  'Thiên Lao',
  'Nguyên Vũ',
  'Tư Mệnh',
  'Câu Trần',
] as const;

const HOANG_DAO_GODS = new Set(['Thanh Long', 'Minh Đường', 'Kim Quỹ', 'Ngọc Đường']);
const BINH_THUONG_GODS = new Set(['Kim Đường', 'Tư Mệnh']);

const TRUC = ['Kiến', 'Trừ', 'Mãn', 'Bình', 'Định', 'Chấp', 'Phá', 'Nguy', 'Thành', 'Thu', 'Khai', 'Bế'] as const;

const JOY_DIRECTION = [
  'Đông Bắc',
  'Tây Bắc',
  'Tây Nam',
  'Chính Nam',
  'Đông Nam',
  'Đông Bắc',
  'Tây Bắc',
  'Tây Nam',
  'Chính Nam',
  'Đông Nam',
] as const;

const WEALTH_DIRECTION = [
  'Đông Nam',
  'Đông Nam',
  'Chính Đông',
  'Chính Đông',
  'Chính Bắc',
  'Chính Nam',
  'Chính Tây',
  'Chính Tây',
  'Chính Nam',
  'Chính Nam',
] as const;

const TRUC_HINT: Record<(typeof TRUC)[number], { good: string; bad: string }> = {
  Kiến: { good: 'Xuất hành, gặp gỡ, cầu tài nhẹ', bad: 'Động thổ, an táng' },
  Trừ: { good: 'Dọn dẹp, chữa bệnh, giải hạn', bad: 'Khai trương, cưới hỏi' },
  Mãn: { good: 'Cúng tế, cầu phúc, nhập học', bad: 'Khởi công lớn' },
  Bình: { good: 'San nền, sửa đường, việc thường', bad: 'Kiện tụng, tranh chấp' },
  Định: { good: 'Ký kết, cưới hỏi, nhập trạch', bad: 'Kiện cáo, xuất hành xa' },
  Chấp: { good: 'Săn bắt, thu hoạch, lập kho', bad: 'Mở cửa hàng mới' },
  Phá: { good: 'Phá dỡ, chữa bệnh, trừ bỏ việc cũ', bad: 'Cưới hỏi, khai trương' },
  Nguy: { good: 'Cúng sao, cầu an', bad: 'Leo cao, xuất hành đường thủy' },
  Thành: { good: 'Khai trương, nhập học, cưới hỏi', bad: 'Kiện tụng' },
  Thu: { good: 'Thu nợ, nhập kho, gieo trồng', bad: 'An táng, khởi công mộ phần' },
  Khai: { good: 'Khai trương, xuất hành, động thổ', bad: 'An táng' },
  Bế: { good: 'Đắp đê, bế cửa, củng cố nhà cửa', bad: 'Khai trương, xuất hành xa' },
};

function monthCanChi(lunarMonth: number, lunarYear: number): string {
  const yearCan = (lunarYear + 6) % 10;
  const can = (yearCan * 2 + lunarMonth + 1) % 10;
  const chi = (lunarMonth + 1) % 12;
  return `${CAN[can]} ${CHI[chi]}`;
}

function solarTermName(dd: number, mm: number, yy: number): string {
  const deg = getSunLongitudeDeg(dd, mm, yy);
  return SOLAR_TERMS[Math.floor(deg / 15) % 24];
}

function dayGod(lunarMonth: number, dayChi: number): string {
  const startChi = ((lunarMonth - 1) % 6) * 2;
  const offset = (dayChi - startChi + 12) % 12;
  return DAY_GODS[offset];
}

function dayTruc(lunarMonth: number, dayChi: number): (typeof TRUC)[number] {
  const monthChi = (lunarMonth + 1) % 12;
  return TRUC[(dayChi - monthChi + 12) % 12];
}

function qualityOf(god: string): DayQuality {
  if (HOANG_DAO_GODS.has(god)) return 'hoangdao';
  if (BINH_THUONG_GODS.has(god)) return 'binhthuong';
  return 'hacdao';
}

function qualityLabel(quality: DayQuality): string {
  if (quality === 'hoangdao') return 'Hoàng đạo';
  if (quality === 'hacdao') return 'Hắc đạo';
  return 'Bình thường';
}

function hourSlots(dayChi: number): { lucky: HourSlot[]; unlucky: HourSlot[] } {
  const luckySet = new Set(LUCKY_HOURS_BY_CHI[dayChi]);
  const lucky: HourSlot[] = [];
  const unlucky: HourSlot[] = [];
  CHI.forEach((chi, index) => {
    const slot: HourSlot = {
      chi,
      range: HOUR_RANGES[index],
      label: `${chi} (${HOUR_RANGES[index]})`,
      lucky: luckySet.has(index),
    };
    if (slot.lucky) lucky.push(slot);
    else unlucky.push(slot);
  });
  return { lucky, unlucky };
}

export function formatLunarFull(lunar: LunarDate): string {
  const leap = lunar.leap ? ' nhuận' : '';
  return `Ngày ${lunar.day} tháng ${lunar.month}${leap} năm ${getCanChiYear(lunar.year)}`;
}

export function lunarDayShort(lunar: LunarDate): string {
  if (lunar.day === 1) return `${lunar.day}/${lunar.month}${lunar.leap ? 'N' : ''}`;
  return String(lunar.day);
}

/** Tính đủ tờ lịch cho một ngày dương lịch bất kỳ, hoàn toàn offline. */
export function getPerpetualDayInfo(date: Date): PerpetualDayInfo {
  const solarDay = date.getDate();
  const solarMonth = date.getMonth() + 1;
  const solarYear = date.getFullYear();
  const lunar = convertSolar2Lunar(solarDay, solarMonth, solarYear);
  const dayChi = getDayChiIndex(solarDay, solarMonth, solarYear);
  const dayCan = getDayCanIndex(solarDay, solarMonth, solarYear);
  const god = dayGod(lunar.month, dayChi);
  const quality = qualityOf(god);
  const truc = dayTruc(lunar.month, dayChi);
  const hours = hourSlots(dayChi);
  const hint = TRUC_HINT[truc];

  return {
    solarDay,
    solarMonth,
    solarYear,
    weekday: weekdayFullLabel(date),
    lunar,
    lunarLabel: formatLunarFull(lunar),
    canChiDay: `Ngày ${getCanChiDay(solarDay, solarMonth, solarYear)}`,
    canChiMonth: `Tháng ${monthCanChi(lunar.month, lunar.year)}`,
    canChiYear: `Năm ${getCanChiYear(lunar.year)}`,
    solarTerm: solarTermName(solarDay, solarMonth, solarYear),
    quality,
    qualityLabel: `${qualityLabel(quality)} · ${god} · Trực ${truc}`,
    luckyHours: hours.lucky,
    unluckyHours: hours.unlucky,
    joyDirection: JOY_DIRECTION[dayCan],
    wealthDirection: WEALTH_DIRECTION[dayCan],
    shouldDo:
      quality === 'hoangdao'
        ? `${hint.good}. Ngày hoàng đạo thuận xuất hành, hội họp.`
        : `${hint.good}.`,
    shouldAvoid:
      quality === 'hacdao'
        ? `${hint.bad}. Ngày hắc đạo hạn chế đại sự.`
        : hint.bad,
  };
}

export function shiftDate(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

export function monthGrid(year: number, month: number): (Date | null)[] {
  const first = new Date(year, month - 1, 1);
  const pad = (first.getDay() + 6) % 7;
  const days = new Date(year, month, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: pad }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(new Date(year, month - 1, day));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function formatSolarHero(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}
