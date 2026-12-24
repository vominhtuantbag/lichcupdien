import { useMemo } from 'react';

import { getCurrentWeekDays } from '@/utils/date';

/** Tính danh sách T2 → CN của tuần hiện hành. */
export function useWeekDays() {
  return useMemo(() => getCurrentWeekDays(new Date()), []);
}
