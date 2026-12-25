import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing, Type } from '@/config/theme';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { getHolidaysForMonth } from '@/services/calendarService';
import { convertSolar2Lunar } from '@/services/lunarCalendar';
import type { HolidayItem } from '@/types';
import { toIsoDate } from '@/utils/date';
import {
  formatSolarHero,
  getPerpetualDayInfo,
  lunarDayShort,
  monthGrid,
  shiftDate,
} from '@/utils/perpetualCalendar';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

function sameDay(a: Date, b: Date): boolean {
  return toIsoDate(a) === toIsoDate(b);
}

export function PerpetualCalendarScreen({ asTab = false }: { asTab?: boolean }) {
  const tabInset = useTabBarInset();
  const today = useMemo(() => new Date(), []);
  const [selected, setSelected] = useState(() => new Date());
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const info = getPerpetualDayInfo(selected);
  const year = selected.getFullYear();
  const month = selected.getMonth() + 1;
  const cells = useMemo(() => monthGrid(year, month), [month, year]);
  const holidayDates = useMemo(() => new Set(holidays.map((item) => item.date)), [holidays]);
  const dayHolidays = holidays.filter((item) => item.date === toIsoDate(selected));
  const qualityColor =
    info.quality === 'hoangdao' ? Colors.accent : info.quality === 'hacdao' ? Colors.danger : Colors.primary;
  const qualityBg =
    info.quality === 'hoangdao' ? Colors.accentSoft : info.quality === 'hacdao' ? Colors.dangerSoft : Colors.primarySoft;

  useEffect(() => {
    let cancelled = false;
    void getHolidaysForMonth(year, month)
      .then((list) => {
        if (!cancelled) setHolidays(list);
      })
      .catch(() => {
        if (!cancelled) setHolidays([]);
      });
    return () => {
      cancelled = true;
    };
  }, [month, year]);

  const goToday = () => setSelected(new Date());

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <View style={styles.header}>
          {asTab ? (
            <View style={styles.iconBtn} />
          ) : (
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              hitSlop={8}
              style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={22} color={Colors.primary} />
            </Pressable>
          )}
          <AppText size={20} weight="800" color={Colors.primary} style={styles.headerTitle}>
            Lịch Vạn Niên
          </AppText>
          <Pressable
            onPress={goToday}
            accessibilityRole="button"
            accessibilityLabel="Về hôm nay"
            style={styles.todayBtn}>
            <AppText size={Type.caption} weight="700" color={Colors.primary}>
              Hôm nay
            </AppText>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, asTab ? { paddingBottom: tabInset } : null]}
          showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.heroNav}>
              <Pressable
                onPress={() => setSelected((prev) => shiftDate(prev, -1))}
                accessibilityRole="button"
                accessibilityLabel="Ngày trước"
                style={styles.navBtn}>
                <Ionicons name="chevron-back" size={18} color={Colors.primary} />
              </Pressable>
              <View style={styles.heroCenter}>
                <AppText size={Type.caption} weight="700" color={Colors.textSecondary}>
                  {info.weekday}
                </AppText>
                <AppText size={36} weight="800" color={Colors.primary} tabular>
                  {info.solarDay}
                </AppText>
                <AppText weight="700">{formatSolarHero(selected)}</AppText>
              </View>
              <Pressable
                onPress={() => setSelected((prev) => shiftDate(prev, 1))}
                accessibilityRole="button"
                accessibilityLabel="Ngày sau"
                style={styles.navBtn}>
                <Ionicons name="chevron-forward" size={18} color={Colors.primary} />
              </Pressable>
            </View>

            <AppText size={Type.title} weight="800" color={Colors.accent} style={styles.lunarLine}>
              {info.lunarLabel}
            </AppText>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: qualityBg }]}>
                <AppText size={Type.micro} weight="700" color={qualityColor}>
                  {info.quality === 'hoangdao' ? 'Hoàng đạo' : info.quality === 'hacdao' ? 'Hắc đạo' : 'Bình thường'}
                </AppText>
              </View>
              {dayHolidays.map((item) => (
                <View key={`${item.date}-${item.name}`} style={[styles.badge, styles.holidayBadge]}>
                  <AppText size={Type.micro} weight="700" color={Colors.primary}>
                    {item.name}
                  </AppText>
                </View>
              ))}
            </View>

            <View style={styles.canChiRow}>
              {[info.canChiDay, info.canChiMonth, info.canChiYear].map((label) => (
                <View key={label} style={styles.canChiCell}>
                  <AppText size={Type.micro} weight="700" color={Colors.textSecondary}>
                    {label.split(' ')[0]}
                  </AppText>
                  <AppText size={Type.caption} weight="800" color={Colors.primary}>
                    {label.split(' ').slice(1).join(' ')}
                  </AppText>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.monthHead}>
              <Pressable
                onPress={() =>
                  setSelected((prev) => {
                    const next = new Date(prev.getFullYear(), prev.getMonth() - 1, 1);
                    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
                    return new Date(next.getFullYear(), next.getMonth(), Math.min(prev.getDate(), last));
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Tháng trước"
                style={styles.navBtn}>
                <Ionicons name="chevron-back" size={16} color={Colors.primary} />
              </Pressable>
              <AppText weight="800" color={Colors.primary}>
                Tháng {month} / {year}
              </AppText>
              <Pressable
                onPress={() =>
                  setSelected((prev) => {
                    const next = new Date(prev.getFullYear(), prev.getMonth() + 1, 1);
                    const last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
                    return new Date(next.getFullYear(), next.getMonth(), Math.min(prev.getDate(), last));
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Tháng sau"
                style={styles.navBtn}>
                <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
              </Pressable>
            </View>
            <View style={styles.weekRow}>
              {WEEKDAYS.map((label) => (
                <AppText key={label} size={Type.micro} weight="700" color={Colors.textMuted} style={styles.weekCell}>
                  {label}
                </AppText>
              ))}
            </View>
            <View style={styles.grid}>
              {cells.map((date, index) => {
                if (!date) return <View key={`empty-${index}`} style={styles.dayCell} />;
                const lunar = convertSolar2Lunar(date.getDate(), date.getMonth() + 1, date.getFullYear());
                const iso = toIsoDate(date);
                const selectedDay = sameDay(date, selected);
                const isToday = sameDay(date, today);
                const highlightLunar = lunar.day === 1 || lunar.day === 15;
                return (
                  <Pressable
                    key={iso}
                    onPress={() => setSelected(date)}
                    accessibilityRole="button"
                    accessibilityLabel={`Ngày ${date.getDate()}`}
                    style={[styles.dayCell, selectedDay && styles.daySelected, isToday && !selectedDay && styles.dayToday]}>
                    <AppText
                      size={Type.body}
                      weight="800"
                      tabular
                      color={selectedDay ? Colors.white : Colors.text}>
                      {date.getDate()}
                    </AppText>
                    <AppText
                      size={9}
                      weight={highlightLunar ? '800' : '600'}
                      color={selectedDay ? Colors.white : highlightLunar ? Colors.accent : Colors.textMuted}>
                      {lunarDayShort(lunar)}
                    </AppText>
                    {holidayDates.has(iso) ? (
                      <View style={[styles.holidayDot, selectedDay && styles.holidayDotOn]} />
                    ) : (
                      <View style={styles.holidayDotOff} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <AppText weight="800" color={Colors.primary}>
              Giờ hoàng đạo
            </AppText>
            <View style={styles.hourGrid}>
              {info.luckyHours.map((hour) => (
                <View key={hour.chi} style={styles.hourChip}>
                  <AppText size={Type.caption} weight="700" color={Colors.primary}>
                    {hour.label}
                  </AppText>
                </View>
              ))}
            </View>
            <AppText size={Type.caption} color={Colors.textSecondary}>
              Giờ hắc đạo: {info.unluckyHours.map((hour) => hour.chi).join(', ')}
            </AppText>
          </View>

          <View style={styles.card}>
            <AppText weight="800" color={Colors.primary}>
              Thông tin ngày
            </AppText>
            <InfoRow label="Tiết khí" value={info.solarTerm} />
            <InfoRow label="Sao ngày" value={info.qualityLabel} />
            <InfoRow label="Hỷ thần" value={info.joyDirection} />
            <InfoRow label="Tài thần" value={info.wealthDirection} />
            <InfoRow label="Nên làm" value={info.shouldDo} />
            <InfoRow label="Nên tránh" value={info.shouldAvoid} />
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <AppText size={Type.caption} weight="700" color={Colors.textSecondary} style={styles.infoLabel}>
        {label}
      </AppText>
      <AppText size={Type.caption} style={styles.infoValue}>
        {value}
      </AppText>
    </View>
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  headerTitle: { flex: 1 },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtn: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  content: {
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  hero: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  heroNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCenter: { alignItems: 'center', gap: 2 },
  lunarLine: { textAlign: 'center' },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  badge: {
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  holidayBadge: { backgroundColor: Colors.primarySoft },
  canChiRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  canChiCell: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  monthHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekRow: { flexDirection: 'row' },
  weekCell: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.2857%',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    paddingVertical: 4,
    gap: 1,
  },
  daySelected: { backgroundColor: Colors.primaryDark },
  dayToday: { backgroundColor: Colors.primarySoft },
  holidayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.danger,
  },
  holidayDotOn: { backgroundColor: Colors.accent },
  holidayDotOff: { width: 5, height: 5 },
  hourGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hourChip: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  infoRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  infoLabel: { width: 72 },
  infoValue: { flex: 1 },
});
