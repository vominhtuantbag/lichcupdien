import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Skeleton } from '@/components/ui/Skeleton';
import { Colors, Layout, Radius, Spacing, Type } from '@/config/theme';
import { getHolidaysForMonth } from '@/services/calendarService';
import { convertSolar2Lunar } from '@/services/lunarCalendar';
import type { HolidayItem } from '@/types';
import { formatLunar, formatSolar, parseIsoDate, toIsoDate, weekdayFullLabel } from '@/utils/date';

type HolidayPhase = 'today' | 'upcoming' | 'past';

const PHASE_LABEL: Record<HolidayPhase, string> = {
  today: 'Hôm nay',
  upcoming: 'Sắp tới',
  past: 'Đã qua',
};

function phaseOf(iso: string, today: string): HolidayPhase {
  if (iso === today) return 'today';
  return iso > today ? 'upcoming' : 'past';
}

function lunarLabel(iso: string): string {
  const date = parseIsoDate(iso);
  const lunar = convertSolar2Lunar(date.getDate(), date.getMonth() + 1, date.getFullYear());
  const label = formatLunar(lunar.day, lunar.month, lunar.year);
  return lunar.leap ? `${label} (nhuận)` : label;
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(year, month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function MonthHolidaysScreen() {
  const today = new Date();
  const todayIso = toIsoDate(today);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [holidays, setHolidays] = useState<HolidayItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    void getHolidaysForMonth(year, month)
      .then((list) => {
        if (cancelled) return;
        setHolidays(list);
        setError('');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setHolidays([]);
        setError(err instanceof Error ? err.message : 'Không tải được ngày lễ');
      });
    return () => {
      cancelled = true;
    };
  }, [month, year]);

  const move = (delta: number) => {
    const next = shiftMonth(year, month, delta);
    setYear(next.year);
    setMonth(next.month);
    setHolidays(null);
    setError('');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <View style={styles.titleRow}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            hitSlop={8}>
            <Ionicons name="chevron-back" size={22} color={Colors.primary} />
          </Pressable>
          <AppText size={20} weight="800" color={Colors.primary}>
            Ngày lễ trong tháng
          </AppText>
        </View>

        <View style={styles.monthBar}>
          <Pressable
            onPress={() => move(-1)}
            accessibilityRole="button"
            accessibilityLabel="Tháng trước"
            style={styles.monthBtn}>
            <Ionicons name="chevron-back" size={18} color={Colors.primary} />
          </Pressable>
          <AppText weight="800" color={Colors.primary}>
            Tháng {month} / {year}
          </AppText>
          <Pressable
            onPress={() => move(1)}
            accessibilityRole="button"
            accessibilityLabel="Tháng sau"
            style={styles.monthBtn}>
            <Ionicons name="chevron-forward" size={18} color={Colors.primary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {holidays === null ? (
            <View style={styles.card}>
              <Skeleton height={18} width={160} />
              <Skeleton height={64} radius={Radius.md} />
              <Skeleton height={64} radius={Radius.md} />
              <Skeleton height={64} radius={Radius.md} />
            </View>
          ) : holidays.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={22} color={Colors.accent} />
              <AppText color={Colors.textSecondary}>Không có ngày lễ trong tháng này.</AppText>
              {error ? (
                <AppText size={Type.caption} color={Colors.danger}>
                  {error}
                </AppText>
              ) : null}
            </View>
          ) : (
            holidays.map((item) => {
              const date = parseIsoDate(item.date);
              const phase = phaseOf(item.date, todayIso);
              const badgeColor =
                phase === 'today' ? Colors.danger : phase === 'upcoming' ? Colors.accent : Colors.textMuted;
              const badgeBg =
                phase === 'today' ? Colors.dangerSoft : phase === 'upcoming' ? Colors.accentSoft : Colors.pill;
              return (
                <View key={`${item.date}-${item.name}`} style={styles.card}>
                  <View style={styles.cardHead}>
                    <View style={styles.dateBlock}>
                      <AppText size={Type.title} weight="800" tabular>
                        {formatSolar(date)}
                      </AppText>
                      <AppText size={Type.caption} color={Colors.textSecondary}>
                        {weekdayFullLabel(date)}
                      </AppText>
                    </View>
                    <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                      <AppText size={Type.micro} weight="700" color={badgeColor}>
                        {PHASE_LABEL[phase]}
                      </AppText>
                    </View>
                  </View>
                  <AppText weight="700" color={Colors.primary}>
                    {item.name}
                  </AppText>
                  <AppText size={Type.caption} color={Colors.textSecondary}>
                    Âm lịch: {lunarLabel(item.date)}
                  </AppText>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  monthBar: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 48,
    paddingHorizontal: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
  },
  content: {
    gap: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: 6,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  dateBlock: {
    gap: 2,
  },
  badge: {
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  empty: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
});
