import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Type } from '@/config/theme';
import { useGoBackOrHome } from '@/hooks/useGoBackOrHome';

interface BackButtonProps {
  label?: string;
  showLabel?: boolean;
  color?: string;
  size?: number;
  icon?: keyof typeof Ionicons.glyphMap;
  hitSlop?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Nút Back rõ ràng cho màn phụ/chi tiết; trên Web fallback về Trang chủ khi không có lịch sử. */
export function BackButton({
  label = 'Quay lại',
  showLabel = false,
  color = Colors.primary,
  size = 22,
  icon = 'arrow-back',
  hitSlop = 8,
  accessibilityLabel,
  style,
}: BackButtonProps) {
  const goBack = useGoBackOrHome();
  const [showRootLabel, setShowRootLabel] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const sync = () => setShowRootLabel(globalThis.history?.length <= 1 || !document.referrer);
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  return (
    <Pressable
      onPress={goBack}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (showRootLabel ? 'Về Trang chủ' : label)}
      style={[styles.wrap, style]}>
      <Ionicons name={icon} size={size} color={color} />
      {showLabel || showRootLabel ? (
        <AppText size={Type.caption} weight="700" color={color}>
          {showRootLabel ? 'Trang chủ' : label}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
