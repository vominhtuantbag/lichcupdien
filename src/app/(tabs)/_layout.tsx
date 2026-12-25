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

const WEB_BAR_STYLE =
  Platform.OS === 'web'
    ? ({
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(18px) saturate(160%)',
        WebkitBackdropFilter: 'blur(18px) saturate(160%)',
      } as const)
    : null;

function CustomTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === 'web';

  return (
    <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}>
      <View style={[styles.barShell, WEB_BAR_STYLE]}>
        {isWeb ? null : (
          <BlurView
            intensity={Platform.OS === 'android' ? 90 : 80}
            tint="light"
            blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={[styles.barTint, isWeb ? styles.barTintWeb : styles.barTintNative]} />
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
    backgroundColor: Platform.OS === 'android' ? '#FFFFFF' : 'transparent',
    ...Shadow.floating,
  },
  barTint: {
    ...StyleSheet.absoluteFill,
  },
  barTintWeb: {
    backgroundColor: '#FFFFFF',
  },
  barTintNative: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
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
