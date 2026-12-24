import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { useAppStore } from '@/store/appStore';

export function MapScreen() {
  const facilities = useAppStore((s) => s.facilities);
  const location = useAppStore((s) => s.location);
  const tabInset = useTabBarInset();

  const openMaps = (lat?: number, lon?: number, label?: string) => {
    if (lat == null || lon == null) return;
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?ll=${lat},${lon}&q=${encodeURIComponent(label ?? '')}`
        : `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
    void Linking.openURL(url);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <AppText size={20} weight="800" color={Colors.primary}>
          Bản đồ cơ sở
        </AppText>
        <AppText size={13} color={Colors.textSecondary} style={styles.sub}>
          Vị trí hiện tại: {location.displayName}
          {location.coords
            ? ` (${location.coords.latitude.toFixed(4)}, ${location.coords.longitude.toFixed(4)})`
            : ''}
        </AppText>
        <View style={styles.canvas}>
          <Ionicons name="map" size={42} color={Colors.primary} />
          <AppText size={13} color={Colors.textSecondary} style={styles.canvasText}>
            Bản đồ native/Web được mở qua ứng dụng bản đồ hệ thống để hoạt động ổn định trên cả 3 nền tảng.
          </AppText>
        </View>
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: tabInset }]}>
          {facilities.map((item) => (
            <Pressable
              key={item.id}
              style={styles.card}
              onPress={() => openMaps(item.coords?.latitude, item.coords?.longitude, item.name)}>
              <View style={{ flex: 1 }}>
                <AppText weight="700">
                  {item.name} — {item.ward}
                </AppText>
                <AppText size={12} color={Colors.textSecondary}>
                  {item.city ?? 'Miền Tây'}
                </AppText>
              </View>
              <Ionicons name="navigate-outline" size={20} color={Colors.primary} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: { flex: 1, width: '100%', maxWidth: Layout.maxContentWidth, alignSelf: 'center', padding: Spacing.lg },
  sub: { marginTop: 6, marginBottom: Spacing.md },
  canvas: {
    backgroundColor: '#E8EEF6',
    borderRadius: Radius.lg,
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    gap: 8,
  },
  canvasText: { textAlign: 'center' },
  list: { gap: 10, paddingBottom: 24 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
