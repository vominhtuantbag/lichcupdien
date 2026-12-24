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
  const syncColor =
    outageSync.status === 'error'
      ? Colors.danger
      : outageSync.status === 'mock'
        ? Colors.accent
        : Colors.textSecondary;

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
        <AppText size={Type.micro} color={syncColor} style={styles.sync}>
          {outageSync.message}
        </AppText>
        {outageSync.status === 'error' || outageSync.status === 'mock' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thử lại đồng bộ EVNSPC"
            onPress={() => void refreshOutages(true)}
            style={styles.retryBtn}>
            <AppText size={Type.micro} weight="700" color={Colors.primary}>
              Thử lại
            </AppText>
          </Pressable>
        ) : null}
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
        {outageSync.status === 'error' && outages.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, styles.emptyIconError]}>
              <Ionicons name="alert-circle" size={22} color={Colors.danger} />
            </View>
            <AppText size={Type.body} weight="700">
              Không lấy được lịch EVNSPC
            </AppText>
            <AppText size={Type.caption} color={Colors.textSecondary} style={styles.emptyCopy}>
              {outageSync.message}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Thử lại đồng bộ EVNSPC"
              onPress={() => void refreshOutages(true)}
              style={styles.retryBtn}>
              <AppText size={Type.caption} weight="700" color={Colors.primary}>
                Thử lại
              </AppText>
            </Pressable>
          </View>
        ) : outages.length === 0 ? (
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
            const alert = phase !== 'done';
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
                    <AppText size={Type.body} weight="700" style={styles.slotArea} numberOfLines={2}>
                      {item.area}
                    </AppText>
                    <View style={[styles.phasePill, alert ? styles.phaseAlert : styles.phaseDone]}>
                      <AppText
                        size={Type.micro}
                        weight="700"
                        color={alert ? Colors.danger : Colors.textSecondary}>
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
    backgroundColor: Colors.primary,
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
    backgroundColor: Colors.primary,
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
  },
  phasePill: {
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  phaseAlert: {
    backgroundColor: Colors.dangerSoft,
  },
  phaseDone: {
    backgroundColor: Colors.pill,
  },
});
