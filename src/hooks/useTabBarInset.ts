import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Layout, Spacing } from '@/config/theme';

/** Khoảng trống đáy để nội dung không bị frosted tab bar che. */
export function useTabBarInset(): number {
  const insets = useSafeAreaInsets();
  return Layout.tabBarHeight + Math.max(insets.bottom, Spacing.sm) + Spacing.lg;
}
