import { router } from 'expo-router';
import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountCard } from '@/components/profile/AccountCard';
import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';
import { Env } from '@/config/env';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_CHANNEL_LABELS,
  type NotificationChannel,
} from '@/config/notificationSettings';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { StorageKeys, storageSetJson } from '@/services/storage';
import { useAppStore } from '@/store/appStore';

export function ProfileScreen() {
  const location = useAppStore((s) => s.location);
  const facilities = useAppStore((s) => s.facilities);
  const bannerAutoScroll = useAppStore((s) => s.bannerAutoScroll);
  const notificationSettings = useAppStore((s) => s.notificationSettings);
  const updateNotificationSettings = useAppStore((s) => s.updateNotificationSettings);
  const setLocationPickerVisible = useAppStore((s) => s.setLocationPickerVisible);
  const tabInset = useTabBarInset();
  const { session, setSession } = useAuthSession();

  const defaultFacility = facilities.find((item) => item.isDefault);
  const hotDraft = useRef(String(notificationSettings.hotThresholdC));
  const coldDraft = useRef(String(notificationSettings.coldThresholdC));

  const setChannel = (channel: NotificationChannel, value: boolean) => {
    void updateNotificationSettings({
      ...notificationSettings,
      channels: { ...notificationSettings.channels, [channel]: value },
    });
  };

  const setThreshold = (key: 'hotThresholdC' | 'coldThresholdC', raw: string) => {
    const parsed = Number(raw.replace(',', '.'));
    if (!Number.isFinite(parsed)) return;
    void updateNotificationSettings({ ...notificationSettings, [key]: parsed });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.phone, { paddingBottom: tabInset }]}>
        <AppText size={20} weight="800" color={Colors.primary}>
          Cá nhân
        </AppText>

        <AccountCard session={session} onSessionChange={setSession} />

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
          <AppText weight="800" color={Colors.primary}>
            Cài đặt thông báo
          </AppText>
          {NOTIFICATION_CHANNELS.map((channel) => (
            <View key={channel} style={styles.row}>
              <View style={{ flex: 1 }}>
                <AppText weight="600">{NOTIFICATION_CHANNEL_LABELS[channel]}</AppText>
                <AppText size={12} color={Colors.textSecondary}>
                  Kênh {channel}
                </AppText>
              </View>
              <Switch
                value={notificationSettings.channels[channel]}
                onValueChange={(value) => setChannel(channel, value)}
                trackColor={{ true: Colors.primary }}
              />
            </View>
          ))}
          <View style={styles.thresholdRow}>
            <View style={styles.thresholdField}>
              <AppText size={12} color={Colors.textSecondary}>
                Ngưỡng nóng (°C)
              </AppText>
              <TextInput
                defaultValue={String(notificationSettings.hotThresholdC)}
                keyboardType="numeric"
                onChangeText={(value) => {
                  hotDraft.current = value;
                }}
                onBlur={() => setThreshold('hotThresholdC', hotDraft.current)}
                onSubmitEditing={(event) => setThreshold('hotThresholdC', event.nativeEvent.text || hotDraft.current)}
                style={styles.input}
                accessibilityLabel="Ngưỡng nhiệt độ nóng"
              />
            </View>
            <View style={styles.thresholdField}>
              <AppText size={12} color={Colors.textSecondary}>
                Ngưỡng lạnh (°C)
              </AppText>
              <TextInput
                defaultValue={String(notificationSettings.coldThresholdC)}
                keyboardType="numeric"
                onChangeText={(value) => {
                  coldDraft.current = value;
                }}
                onBlur={() => setThreshold('coldThresholdC', coldDraft.current)}
                onSubmitEditing={(event) => setThreshold('coldThresholdC', event.nativeEvent.text || coldDraft.current)}
                style={styles.input}
                accessibilityLabel="Ngưỡng nhiệt độ lạnh"
              />
            </View>
          </View>
          <AppText size={12} color={Colors.textSecondary}>
            Mặc định: nóng từ {36}°C, lạnh từ {20}°C. Có thể đổi theo nhu cầu.
          </AppText>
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
            EVNSPC:{' '}
            {Env.outagesSnapshotUrl
              ? 'snapshot GitHub'
              : Env.evnspcProxyUrl
                ? 'proxy'
                : Env.useMockOutages
                  ? 'dữ liệu mẫu'
                  : 'chưa cấu hình'}
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: { width: '100%', maxWidth: Layout.maxContentWidth, alignSelf: 'center', padding: Spacing.lg, gap: 12 },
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
  thresholdRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  thresholdField: {
    flex: 1,
    gap: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: Colors.text,
    backgroundColor: Colors.surfaceMuted,
  },
});
