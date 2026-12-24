import { router } from 'expo-router';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';
import { Env } from '@/config/env';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { StorageKeys, storageSetJson } from '@/services/storage';
import { useAppStore } from '@/store/appStore';

export function ProfileScreen() {
  const location = useAppStore((s) => s.location);
  const facilities = useAppStore((s) => s.facilities);
  const bannerAutoScroll = useAppStore((s) => s.bannerAutoScroll);
  const setLocationPickerVisible = useAppStore((s) => s.setLocationPickerVisible);
  const tabInset = useTabBarInset();

  const defaultFacility = facilities.find((item) => item.isDefault);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.phone, { paddingBottom: tabInset }]}>
        <AppText size={20} weight="800" color={Colors.primary}>
          Cá nhân
        </AppText>

        <View style={styles.card}>
          <AppText size={12} color={Colors.textSecondary}>
            Vị trí hiện tại
          </AppText>
          <AppText weight="700">{location.displayName}</AppText>
          <AppText size={12} color={Colors.textSecondary}>
            Nguồn: {location.source === 'gps' ? 'GPS' : location.source === 'manual' ? 'Chọn tay' : 'Mặc định'}
          </AppText>
          <Pressable onPress={() => setLocationPickerVisible(true)}>
            <AppText color={Colors.primary} weight="600">
              Đổi phường/xã
            </AppText>
          </Pressable>
        </View>

        <View style={styles.card}>
          <AppText size={12} color={Colors.textSecondary}>
            Cơ sở mặc định
          </AppText>
          <AppText weight="700">
            {defaultFacility ? `${defaultFacility.name} — ${defaultFacility.ward}` : 'Chưa chọn'}
          </AppText>
          <Pressable onPress={() => router.push('/facilities')}>
            <AppText color={Colors.primary} weight="600">
              Quản lý địa điểm yêu thích
            </AppText>
          </Pressable>
        </View>

        <View style={[styles.card, styles.row]}>
          <View style={{ flex: 1 }}>
            <AppText weight="600">Tự động cuộn banner</AppText>
            <AppText size={12} color={Colors.textSecondary}>
              Carousel 5 banner trên Trang chủ
            </AppText>
          </View>
          <Switch
            value={bannerAutoScroll}
            onValueChange={(value) => {
              useAppStore.setState({ bannerAutoScroll: value });
              void storageSetJson(StorageKeys.bannerAutoScroll, value);
            }}
            trackColor={{ true: Colors.primary }}
          />
        </View>

        <View style={styles.card}>
          <AppText weight="600">Cấu hình dữ liệu từ xa</AppText>
          <AppText size={12} color={Colors.textSecondary}>
            Banner: {Env.bannerJsonUrl ? 'đã cấu hình' : 'dùng mặc định'}
          </AppText>
          <AppText size={12} color={Colors.textSecondary}>
            Thời tiết: Open-Meteo
          </AppText>
          <AppText size={12} color={Colors.textSecondary}>
            EVNSPC: {Env.evnspcProxyUrl ? 'proxy' : 'dữ liệu mẫu'}
          </AppText>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: { flex: 1, width: '100%', maxWidth: Layout.maxContentWidth, alignSelf: 'center', padding: Spacing.lg, gap: 12 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
