import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing, Type } from '@/config/theme';
import type { OutageSlot } from '@/types';
import { getOutagePhase, outagePhaseLabel } from '@/utils/outage';

interface LookupResultCardProps {
  title: string;
  subtitle?: string;
  outages: OutageSlot[];
}

function formatRange(item: OutageSlot): string {
  const start = item.startDate ?? item.date;
  const end = item.endDate ?? item.date;
  const startLabel = start.split('-').reverse().join('/');
  const endLabel = end.split('-').reverse().join('/');
  const time = item.timeRange || `${item.startTime} – ${item.endTime}`;
  if (start === end) return `${startLabel} · ${time}`;
  return `${startLabel} → ${endLabel} · ${time}`;
}

export function LookupResultCard({ title, subtitle, outages }: LookupResultCardProps) {
  return (
    <View style={styles.card}>
      <AppText size={Type.title} weight="800" color={Colors.primary}>
        {title}
      </AppText>
      {subtitle ? (
        <AppText size={Type.caption} color={Colors.textSecondary}>
          {subtitle}
        </AppText>
      ) : null}

      {outages.length === 0 ? (
        <AppText color={Colors.textSecondary}>Không có lịch ngừng/giảm cung cấp điện trong tuần này.</AppText>
      ) : (
        outages.map((item) => {
          const phase = getOutagePhase(item);
          const phaseColor =
            phase === 'ongoing' ? Colors.danger : phase === 'upcoming' ? Colors.accent : Colors.textMuted;
          return (
            <View key={item.id} style={styles.slot}>
              <View style={styles.slotHead}>
                <AppText weight="700" style={styles.area}>
                  {item.area || item.ward}
                </AppText>
                <AppText size={Type.micro} weight="700" color={phaseColor}>
                  {outagePhaseLabel(phase)}
                </AppText>
              </View>
              <AppText size={Type.caption} color={Colors.textSecondary}>
                Khu vực: {item.ward}
              </AppText>
              <AppText size={Type.caption}>{formatRange(item)}</AppText>
              {item.reason ? (
                <AppText size={Type.caption} color={Colors.textSecondary}>
                  Lý do: {item.reason}
                </AppText>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  slot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    gap: 3,
  },
  slotHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  area: {
    flex: 1,
  },
});
