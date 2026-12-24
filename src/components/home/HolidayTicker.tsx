import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing, Type } from '@/config/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatHolidayItem } from '@/services/calendarService';
import type { HolidayItem } from '@/types';

const TICKER_HEIGHT = 40;
const INTERVAL_MS = 3000;
const SLIDE_MS = 420;

interface HolidayTickerProps {
  holidays: HolidayItem[];
}

function TickerLine({ item }: { item: HolidayItem }) {
  return (
    <View style={styles.line}>
      <Ionicons name="calendar-outline" size={15} color={Colors.primary} />
      <AppText size={Type.caption} weight="700" color={Colors.primary} numberOfLines={1} style={styles.label}>
        {formatHolidayItem(item)}
      </AppText>
    </View>
  );
}

export function HolidayTicker({ holidays }: HolidayTickerProps) {
  const reduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [slots, setSlots] = useState<[number, number]>([0, 1]);
  const indexRef = useRef(0);
  const activeRef = useRef(0);
  const mountedRef = useRef(true);
  const [pos0] = useState(() => new Animated.Value(0));
  const [pos1] = useState(() => new Animated.Value(TICKER_HEIGHT));
  const [op0] = useState(() => new Animated.Value(1));
  const [op1] = useState(() => new Animated.Value(0));

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (holidays.length <= 1) return;
    const timer = setInterval(() => {
      const current = indexRef.current;
      const next = (current + 1) % holidays.length;
      const active = activeRef.current;
      const idle = active === 0 ? 1 : 0;
      const activePos = active === 0 ? pos0 : pos1;
      const idlePos = idle === 0 ? pos0 : pos1;
      const activeOp = active === 0 ? op0 : op1;
      const idleOp = idle === 0 ? op0 : op1;
      const queueNext = () => {
        if (!mountedRef.current) return;
        indexRef.current = next;
        activeRef.current = idle;
        activePos.setValue(TICKER_HEIGHT);
        activeOp.setValue(0);
        setSlots((prev) => {
          const copy: [number, number] = [prev[0], prev[1]];
          copy[active] = (next + 1) % holidays.length;
          return copy;
        });
      };

      if (reduceMotion) {
        idlePos.setValue(0);
        idleOp.setValue(1);
        queueNext();
        return;
      }

      Animated.parallel([
        Animated.timing(activePos, {
          toValue: -TICKER_HEIGHT,
          duration: SLIDE_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(activeOp, {
          toValue: 0,
          duration: SLIDE_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(idlePos, {
          toValue: 0,
          duration: SLIDE_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(idleOp, {
          toValue: 1,
          duration: SLIDE_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) queueNext();
      });
    }, INTERVAL_MS);

    return () => clearInterval(timer);
  }, [holidays, op0, op1, pos0, pos1, reduceMotion]);

  if (holidays.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Không có ngày lễ trong tháng này. Mở danh sách ngày lễ"
        onPress={() => router.push('/holidays')}
        style={({ pressed }) => [styles.ticker, styles.tickerMuted, pressed && styles.pressed]}>
        <AppText size={Type.caption} color={Colors.textMuted} numberOfLines={1} style={styles.label}>
          Không có ngày lễ trong tháng này
        </AppText>
        <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
      </Pressable>
    );
  }

  const single = holidays.length === 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Mở danh sách ngày lễ trong tháng"
      android_ripple={{ color: Colors.primarySoft }}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={() => router.push('/holidays')}
      style={({ pressed }) => [
        styles.ticker,
        (pressed || hovered) && styles.tickerActive,
        Platform.OS === 'web' && hovered ? { cursor: 'pointer' as const } : null,
      ]}>
      <View style={styles.viewport}>
        {single ? (
          <TickerLine item={holidays[0]} />
        ) : (
          [0, 1].map((slot) => (
            <Animated.View
              key={slot}
              style={[
                styles.slide,
                {
                  opacity: slot === 0 ? op0 : op1,
                  transform: [{ translateY: slot === 0 ? pos0 : pos1 }],
                },
              ]}>
              <TickerLine item={holidays[slots[slot] % holidays.length]} />
            </Animated.View>
          ))
        )}
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ticker: {
    height: TICKER_HEIGHT,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primarySoft,
    paddingLeft: 12,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    overflow: 'hidden',
  },
  tickerMuted: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tickerActive: {
    backgroundColor: '#DCE8F4',
  },
  pressed: {
    opacity: 0.86,
  },
  viewport: {
    flex: 1,
    height: TICKER_HEIGHT,
    overflow: 'hidden',
  },
  slide: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: TICKER_HEIGHT,
    justifyContent: 'center',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: TICKER_HEIGHT,
  },
  label: {
    flex: 1,
  },
});
