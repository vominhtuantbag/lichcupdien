import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { BentoCard } from '@/components/ui/BentoCard';
import { AppText } from '@/components/ui/AppText';
import { visibleFavoriteLocations } from '@/config/favorites';
import { Colors, Layout, Radius, Spacing, Type } from '@/config/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useWeekDays } from '@/hooks/useWeekDays';
import { outageMatchesFacility } from '@/services/evnspcService';
import { useAppStore, useDayOutages, useSelectedFacility } from '@/store/appStore';
import { getOutagePhase, outagePhaseLabel } from '@/utils/outage';

export function WeeklyOutageCard() {
  const days = useWeekDays();
  const reduceMotion = useReducedMotion();
  const selectedDayIso = useAppStore((s) => s.selectedDayIso);
  const setSelectedDayIso = useAppStore((s) => s.setSelectedDayIso);
  const facilities = visibleFavoriteLocations(useAppStore((s) => s.facilities));
  const selectedFacilityId = useAppStore((s) => s.selectedFacilityId);
  const setSelectedFacilityId = useAppStore((s) => s.setSelectedFacilityId);
  const weekOutages = useAppStore((s) => s.weekOutages);
  const outageSync = useAppStore((s) => s.outageSync);
  const refreshOutages = useAppStore((s) => s.refreshOutages);
  const outages = useDayOutages();
  const selectedFacility = useSelectedFacility();
  const syncLabel = outageSync.message.startsWith('Cập nhật lúc ')
    ? outageSync.message.split(' · ')[0]
    : '';
  const hasSyncedData = Boolean(syncLabel || weekOutages.length);

  const outageDays = new Set(
    weekOutages
      .filter((item) => !selectedFacility || outageMatchesFacility(item, selectedFacility))
      .map((item) => item.date),
  );

  return (
    <BentoCard style={styles.card}>
      <AppText size={Type.title} weight="800">
        Lịch cúp chi tiết trong tuần
      </AppText>
      <View style={styles.syncRow}>
        {syncLabel ? (
          <AppText size={Type.micro} color={Colors.textSecondary} style={styles.sync}>
            {syncLabel}
          </AppText>
        ) : (
          <View style={styles.sync} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cập nhật lịch EVNSPC"
          disabled={outageSync.status === 'syncing'}
          onPress={() => void refreshOutages(true)}
          style={styles.retryBtn}>
          <AppText size={Type.micro} weight="700" color={Colors.primary}>
            Cập nhật
          </AppText>
        </Pressable>
      </View>

      <View style={styles.segment}>
        {facilities.map((facility) => {
          const active = facility.id === selectedFacilityId;
          return (
            <Pressable
              key={facility.id}
              accessibilityRole="button"
              onPress={() => setSelectedFacilityId(facility.id)}
              style={[styles.segmentItem, active && styles.segmentItemActive]}>
              <AppText
                size={Type.caption}
                weight="700"
                color={active ? Colors.white : Colors.primary}
                numberOfLines={1}>
                {facility.name}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.days}>
        {days.map((day) => {
          const selected = day.isoDate === selectedDayIso;
          const hasOutage = outageDays.has(day.isoDate);
          return (
            <Pressable
              key={day.isoDate}
              accessibilityRole="button"
              accessibilityLabel={day.label}
              style={styles.dayItem}
              onPress={() => setSelectedDayIso(day.isoDate)}>
              <View
                style={[
                  styles.dayBubble,
                  day.isToday && styles.dayToday,
                  selected && styles.daySelected,
                ]}>
                <AppText
                  size={Type.caption}
                  weight={selected || day.isToday ? '800' : '600'}
                  color={selected ? Colors.white : day.isToday ? Colors.primary : Colors.textSecondary}>
                  {day.label}
                </AppText>
              </View>
              <View style={[styles.outageDot, hasOutage ? styles.outageDotOn : styles.outageDotOff]} />
            </Pressable>
          );
        })}
      </View>

      <Animated.View
        key={`${selectedFacilityId}-${selectedDayIso}`}
        layout={reduceMotion ? undefined : LinearTransition.duration(220)}
        entering={reduceMotion ? undefined : FadeIn.duration(180)}
        exiting={reduceMotion ? undefined : FadeOut.duration(120)}
        style={styles.body}>
        {!hasSyncedData && outages.length === 0 ? null : outages.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="checkmark-circle" size={22} color={Colors.success} />
            </View>
            <AppText size={Type.body} weight="700">
              Không có lịch cúp
            </AppText>
            <AppText size={Type.caption} color={Colors.textSecondary} style={styles.emptyCopy}>
              {selectedFacility
                ? `${selectedFacility.ward} vận hành bình thường trong ngày đã chọn.`
                : 'Chưa chọn cơ sở theo dõi.'}
            </AppText>
          </View>
        ) : (
          outages.map((item) => {
            const phase = getOutagePhase(item);
            const upcoming = phase === 'upcoming';
            const ongoing = phase === 'ongoing';
            const phaseColor = upcoming ? '#B45309' : ongoing ? Colors.danger : Colors.textSecondary;
            return (
              <View key={item.id} style={styles.timeline}>
                <View style={styles.timeCol}>
                  <AppText size={Type.caption} weight="800" tabular color={Colors.primary}>
                    {item.startTime}
                  </AppText>
                  <View style={styles.timeLine} />
                  <AppText size={Type.caption} weight="700" tabular color={Colors.textSecondary}>
                    {item.endTime}
                  </AppText>
                </View>
                <View style={styles.slotCard}>
                  <View style={styles.slotHead}>
                    <AppText size={Type.body} weight="700" style={styles.slotArea}>
                      {item.area}
                    </AppText>
                    <View
                      style={[
                        styles.phasePill,
                        upcoming ? styles.phaseUpcoming : ongoing ? styles.phaseAlert : styles.phaseDone,
                      ]}>
                      <AppText size={Type.micro} weight="700" color={phaseColor}>
                        {outagePhaseLabel(phase)}
                      </AppText>
                    </View>
                  </View>
                  <AppText size={Type.caption} color={Colors.textSecondary} tabular>
                    {item.date.split('-').reverse().join('/')} · {item.startTime} – {item.endTime}
                  </AppText>
                  {item.reason ? (
                    <AppText size={Type.caption} color={Colors.textMuted}>
                      {item.reason}
                    </AppText>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </Animated.View>
    </BentoCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Layout.screenPadding,
    marginBottom: Spacing.lg,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.pill,
    borderRadius: Radius.pill,
    padding: 4,
    marginTop: Spacing.md,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: Radius.pill,
    minWidth: 0,
  },
  segmentItemActive: {
    backgroundColor: Colors.primaryDark,
  },
  days: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
  },
  dayItem: {
    alignItems: 'center',
    gap: 4,
    minWidth: 32,
  },
  dayBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayToday: {
    backgroundColor: Colors.primarySoft,
  },
  daySelected: {
    backgroundColor: Colors.primaryDark,
  },
  outageDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  outageDotOn: {
    backgroundColor: Colors.danger,
  },
  outageDotOff: {
    backgroundColor: 'transparent',
  },
  body: {
    marginTop: Spacing.md,
    gap: 10,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: 6,
  },
  syncRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sync: {
    flex: 1,
  },
  retryBtn: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyIconError: {
    backgroundColor: Colors.dangerSoft,
  },
  emptyCopy: {
    textAlign: 'center',
  },
  timeline: {
    flexDirection: 'row',
    gap: 10,
  },
  timeCol: {
    width: 46,
    alignItems: 'center',
  },
  timeLine: {
    width: 2,
    flex: 1,
    minHeight: 18,
    backgroundColor: Colors.border,
    marginVertical: 4,
  },
  slotCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  slotHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  slotArea: {
    flex: 1,
    flexShrink: 1,
  },
  phasePill: {
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  phaseUpcoming: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  phaseAlert: {
    backgroundColor: Colors.dangerSoft,
  },
  phaseDone: {
    backgroundColor: Colors.pill,
  },
});
