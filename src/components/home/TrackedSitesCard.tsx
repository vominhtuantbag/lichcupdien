import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { BentoCard } from '@/components/ui/BentoCard';
import { AppText } from '@/components/ui/AppText';
import { MAX_FAVORITE_LOCATIONS } from '@/config/favorites';
import { Colors, Layout, Radius, Spacing, Type } from '@/config/theme';
import { useAppStore, useFacilityOverviews } from '@/store/appStore';
import type { FacilityIcon } from '@/types';

const ICONS: Record<FacilityIcon, keyof typeof Ionicons.glyphMap> = {
  home: 'home',
  people: 'people',
  business: 'business',
  store: 'storefront',
  factory: 'construct',
  warehouse: 'file-tray-stacked',
};

export function TrackedSitesCard() {
  const facilities = useFacilityOverviews();
  const selectedFacilityId = useAppStore((s) => s.selectedFacilityId);
  const setSelectedFacilityId = useAppStore((s) => s.setSelectedFacilityId);
  const outageSync = useAppStore((s) => s.outageSync);
  const refreshOutages = useAppStore((s) => s.refreshOutages);
  const syncing = outageSync.status === 'syncing';
  const syncColor =
    outageSync.status === 'error'
      ? Colors.danger
      : outageSync.status === 'mock'
        ? Colors.accent
        : Colors.textSecondary;
  const showRetry = outageSync.status === 'error' || outageSync.status === 'mock';

  return (
    <BentoCard style={styles.card}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/facilities')}
          style={styles.headerLeft}>
          <AppText size={Type.title} weight="800">
            Địa điểm yêu thích
          </AppText>
          <View style={styles.countPill}>
            <AppText size={Type.micro} weight="700" color={Colors.primary} tabular>
              {facilities.length}/{MAX_FAVORITE_LOCATIONS}
            </AppText>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/facilities')}
          hitSlop={8}>
          <AppText size={Type.caption} weight="700" color={Colors.primary}>
            Quản lý
          </AppText>
        </Pressable>
      </View>
      <View style={styles.syncRow}>
        <AppText size={Type.micro} color={syncColor} style={styles.sync}>
          {outageSync.message}
        </AppText>
        {showRetry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thử lại đồng bộ EVNSPC"
            disabled={syncing}
            onPress={() => void refreshOutages(true)}
            style={styles.retryBtn}>
            <AppText size={Type.micro} weight="700" color={Colors.primary}>
              {syncing ? 'Đang thử...' : 'Thử lại'}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.list}>
        {facilities.map((item) => {
          const active = item.id === selectedFacilityId;
          const outage = item.status === 'outage';
          const upcoming = item.status === 'upcoming';
          const unknown = item.status === 'unknown';
          const statusColor = outage
            ? Colors.danger
            : upcoming
              ? Colors.upcoming
              : unknown
                ? Colors.accent
                : Colors.success;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => setSelectedFacilityId(item.id)}
              style={[styles.row, active && styles.rowActive]}>
              <View
                style={[
                  styles.iconWrap,
                  outage && styles.iconWrapOutage,
                  upcoming && styles.iconWrapUpcoming,
                  unknown && styles.iconWrapUnknown,
                ]}>
                <Ionicons name={ICONS[item.icon]} size={18} color={statusColor} />
              </View>
              <View style={styles.meta}>
                <AppText size={Type.body} weight="700" numberOfLines={1}>
                  {item.name} ({item.ward})
                </AppText>
                <View
                  style={[
                    styles.statusPill,
                    outage
                      ? styles.statusOutage
                      : upcoming
                        ? styles.statusUpcoming
                        : unknown
                          ? styles.statusUnknown
                          : styles.statusOk,
                  ]}>
                  <AppText size={Type.micro} weight="700" color={statusColor} numberOfLines={1}>
                    {item.statusLabel}
                  </AppText>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </BentoCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Layout.screenPadding,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  countPill: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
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
  list: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
  },
  rowActive: {
    backgroundColor: Colors.primarySoft,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapOutage: {
    backgroundColor: Colors.dangerSoft,
  },
  iconWrapUpcoming: {
    backgroundColor: Colors.upcomingSoft,
  },
  iconWrapUnknown: {
    backgroundColor: Colors.accentSoft,
  },
  meta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  statusPill: {
    alignSelf: 'flex-start',
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  statusOk: {
    backgroundColor: Colors.successSoft,
  },
  statusUnknown: {
    backgroundColor: Colors.accentSoft,
  },
  statusUpcoming: {
    backgroundColor: Colors.upcomingSoft,
  },
  statusOutage: {
    backgroundColor: Colors.dangerSoft,
  },
});
