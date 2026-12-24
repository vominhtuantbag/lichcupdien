/**
 * Tính pha trăng offline theo chu kỳ synodic (~29.53 ngày).
 * Dùng cho thẻ thông tin chung trên màn hình Chi tiết Thời tiết.
 */

const SYNODIC_MONTH_DAYS = 29.530588853;
/** Mốc trăng non: 2000-01-06 18:14 UTC. */
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export type MoonPhaseId =
  | 'new'
  | 'waxing-crescent'
  | 'first-quarter'
  | 'waxing-gibbous'
  | 'full'
  | 'waning-gibbous'
  | 'last-quarter'
  | 'waning-crescent';

export interface MoonPhaseInfo {
  id: MoonPhaseId;
  name: string;
  illumination: number;
  ageDays: number;
  phase: number;
}

function wrap01(value: number): number {
  return ((value % 1) + 1) % 1;
}

function phaseFromFraction(phase: number): { id: MoonPhaseId; name: string } {
  if (phase < 0.03 || phase >= 0.97) return { id: 'new', name: 'Trăng non' };
  if (phase < 0.22) return { id: 'waxing-crescent', name: 'Trăng lưỡi liềm' };
  if (phase < 0.28) return { id: 'first-quarter', name: 'Bán nguyệt' };
  if (phase < 0.47) return { id: 'waxing-gibbous', name: 'Trăng khuyết' };
  if (phase < 0.53) return { id: 'full', name: 'Trăng tròn' };
  if (phase < 0.72) return { id: 'waning-gibbous', name: 'Trăng khuyết' };
  if (phase < 0.78) return { id: 'last-quarter', name: 'Bán nguyệt' };
  return { id: 'waning-crescent', name: 'Trăng lưỡi liềm' };
}

/** Tên pha trăng tiếng Việt + % chiếu sáng tại thời điểm `now`. */
export function getMoonPhase(now = new Date()): MoonPhaseInfo {
  const days = (now.getTime() - KNOWN_NEW_MOON_MS) / 86_400_000;
  const phase = wrap01(days / SYNODIC_MONTH_DAYS);
  const illumination = Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100);
  const mapped = phaseFromFraction(phase);
  return {
    id: mapped.id,
    name: mapped.name,
    illumination: Math.min(100, Math.max(0, illumination)),
    ageDays: phase * SYNODIC_MONTH_DAYS,
    phase,
  };
}
