import type { OutageSlot } from '@/types';

export type OutagePhase = 'upcoming' | 'ongoing' | 'done';

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function getOutagePhase(slot: OutageSlot, now = new Date()): OutagePhase {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (slot.date > today) return 'upcoming';
  if (slot.date < today) return 'done';
  const current = now.getHours() * 60 + now.getMinutes();
  if (current < toMinutes(slot.startTime)) return 'upcoming';
  if (current > toMinutes(slot.endTime)) return 'done';
  return 'ongoing';
}

export function outagePhaseLabel(phase: OutagePhase): string {
  if (phase === 'ongoing') return 'Đang cúp';
  if (phase === 'done') return 'Đã qua';
  return 'Sắp tới';
}
