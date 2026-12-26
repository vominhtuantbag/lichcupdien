import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Shadow, Spacing, Type } from '@/config/theme';

const TABS: {
  name: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
}[] = [
  { name: 'index', label: 'Trang chủ', icon: 'home-outline', iconActive: 'home' },
  { name: 'weather', label: 'Thời tiết', icon: 'partly-sunny-outline', iconActive: 'partly-sunny' },
  { name: 'search', label: 'Tra cứu', icon: 'search-outline', iconActive: 'search' },
  { name: 'calendar', label: 'Lịch vạn niên', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'profile', label: 'Cá nhân', icon: 'person-outline', iconActive: 'person' },
];

const FROSTED_GLASS_TINT = 'rgba(255, 255, 255, 0.65)';
const FROSTED_BLUR = 'blur(20px) saturate(165%)';

const WEB_BAR_STYLE =
  Platform.OS === 'web'
    ? ({
        backgroundColor: FROSTED_GLASS_TINT,
        backdropFilter: FROSTED_BLUR,
        WebkitBackdropFilter: FROSTED_BLUR,
        borderTopWidth: 1,
        borderTopColor: 'rgba(15, 23, 42, 0.08)',
        ...Shadow.floating,
      } as const)
    : null;

function CustomTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === 'web';

  // Không lọc theo usePathname(): navigator (tabs) chỉ mount trên 5 màn gốc,
  // còn màn phụ nằm ở Stack root nên tự động không render tab bar này.
  return (
    <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}>
      <View style={[styles.barShell, WEB_BAR_STYLE]}>
        {isWeb ? null : (
          <BlurView
            intensity={Platform.OS === 'android' ? 80 : 75}
            tint="light"
            blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
            style={StyleSheet.absoluteFill}
          />
        )}
        {/* Một lớp phủ kính duy nhất, luôn nằm trên BlurView để không che mất hiệu ứng. */}
        <View pointerEvents="none" style={[styles.barTint, isWeb ? styles.barTintWeb : styles.barTintNative]} />
        <View style={styles.bar}>
          {TABS.map((meta) => {
            const index = state.routes.findIndex((route) => route.name === meta.name);
            const route = state.routes[index];
            if (!route) return null;
            const focused = state.index === index;
            return (
              <Pressable
                key={route.key}
                style={styles.item}
                onPress={() => navigateToTab(route.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: focused }}>
                <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                  <Ionicons
                    name={focused ? meta.iconActive : meta.icon}
                    size={20}
                    color={focused ? Colors.primary : Colors.tabInactive}
                  />
                </View>
                <AppText
                  size={Type.micro}
                  weight={focused ? '700' : '500'}
                  color={focused ? Colors.primary : Colors.tabInactive}
                  numberOfLines={1}>
                  {meta.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0 },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Trang chủ' }} />
      <Tabs.Screen name="weather" options={{ title: 'Thời tiết' }} />
      <Tabs.Screen name="search" options={{ title: 'Tra cứu' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Lịch vạn niên' }} />
      <Tabs.Screen name="profile" options={{ title: 'Cá nhân' }} />
      <Tabs.Screen name="map" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    elevation: 10,
    paddingHorizontal: Layout.screenPadding,
    alignItems: 'center',
  },
  barShell: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    height: Layout.tabBarHeight,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    backgroundColor: 'transparent',
    ...Shadow.floating,
  },
  barTint: {
    ...StyleSheet.absoluteFill,
  },
  barTintWeb: {
    backgroundColor: 'transparent',
  },
  barTintNative: {
    backgroundColor: FROSTED_GLASS_TINT,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  iconWrap: {
    width: 34,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: Colors.primarySoft,
  },
});
