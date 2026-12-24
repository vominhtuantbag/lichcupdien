import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { HolidayTicker } from '@/components/home/HolidayTicker';
import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';
import { useAppStore } from '@/store/appStore';

const DATE_SIZE = 13;
const LABEL_COLOR = '#64748B';
const VALUE_COLOR = '#0F172A';
const DIVIDER_COLOR = '#CBD5E1';

export function DateHolidayStrip() {
  const calendar = useAppStore((s) => s.calendar);
  const holidays = useAppStore((s) => s.holidays);
  const [hovered, setHovered] = useState(false);
  const openCalendar = () => router.push('/calendar');

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mở lịch vạn niên"
        onPress={openCalendar}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => [
          styles.card,
          (pressed || hovered) && styles.cardActive,
          Platform.OS === 'web' && hovered ? { cursor: 'pointer' as const } : null,
        ]}>
        <View style={styles.group}>
          <Ionicons name="sunny-outline" size={13} color={Colors.primary} />
          <AppText size={DATE_SIZE} color={LABEL_COLOR} tabular numberOfLines={1}>
            Dương lịch:
          </AppText>
          <AppText size={DATE_SIZE} weight="600" color={VALUE_COLOR} tabular numberOfLines={1}>
            {calendar.solarDate || '--/--/----'}
          </AppText>
        </View>

        <AppText size={DATE_SIZE} color={DIVIDER_COLOR} style={styles.pipe}>
          |
        </AppText>

        <View style={styles.group}>
          <Ionicons name="moon-outline" size={13} color={Colors.accent} />
          <AppText size={DATE_SIZE} color={LABEL_COLOR} tabular numberOfLines={1}>
            Âm lịch:
          </AppText>
          <AppText size={DATE_SIZE} weight="600" color={VALUE_COLOR} tabular numberOfLines={1}>
            {calendar.lunarDate || '--/--/----'}
          </AppText>
        </View>
      </Pressable>

      <HolidayTicker key={holidays.map((item) => `${item.date}-${item.name}`).join('|')} holidays={holidays} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: Layout.screenPadding,
    gap: Spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: Spacing.sm,
  },
  cardActive: {
    backgroundColor: Colors.primarySoft,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pipe: {
    lineHeight: 16,
  },
});
