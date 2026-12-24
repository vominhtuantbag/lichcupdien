import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Shadow, Spacing, Type } from '@/config/theme';
import { useUnreadCount } from '@/store/appStore';

const TABS: {
  name: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
}[] = [
  { name: 'index', label: 'Trang chủ', icon: 'home-outline', iconActive: 'home' },
  { name: 'search', label: 'Tra cứu', icon: 'search-outline', iconActive: 'search' },
  { name: 'map', label: 'Bản đồ', icon: 'location-outline', iconActive: 'location' },
  { name: 'notifications', label: 'Thông báo', icon: 'notifications-outline', iconActive: 'notifications' },
  { name: 'profile', label: 'Cá nhân', icon: 'person-outline', iconActive: 'person' },
];

function CustomTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const unread = useUnreadCount();

  return (
    <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}>
      <View style={styles.barShell}>
        <BlurView
          intensity={Platform.OS === 'android' ? 24 : 48}
          tint="light"
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.barTint} />
        <View style={styles.bar}>
          {state.routes.map((route, index) => {
            const meta = TABS.find((tab) => tab.name === route.name);
            if (!meta) return null;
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
                  {meta.name === 'notifications' && unread > 0 ? <View style={styles.dot} /> : null}
                </View>
                <AppText
                  size={Type.micro}
                  weight={focused ? '700' : '500'}
                  color={focused ? Colors.primary : Colors.tabInactive}>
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
      <Tabs.Screen name="search" options={{ title: 'Tra cứu' }} />
      <Tabs.Screen name="map" options={{ title: 'Bản đồ' }} />
      <Tabs.Screen name="notifications" options={{ title: 'Thông báo' }} />
      <Tabs.Screen name="profile" options={{ title: 'Cá nhân' }} />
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
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.floating,
  },
  barTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.72)',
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
  dot: {
    position: 'absolute',
    top: 2,
    right: 4,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.danger,
  },
});
