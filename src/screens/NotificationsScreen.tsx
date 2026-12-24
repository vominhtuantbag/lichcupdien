import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { useAppStore } from '@/store/appStore';

export function NotificationsScreen() {
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationsRead = useAppStore((s) => s.markNotificationsRead);
  const refreshNotifications = useAppStore((s) => s.refreshNotifications);
  const tabInset = useTabBarInset();

  useEffect(() => {
    void refreshNotifications(true).then(() => markNotificationsRead());
  }, [markNotificationsRead, refreshNotifications]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <View style={styles.header}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Quay lại">
            <Ionicons name="chevron-back" size={24} color={Colors.primary} />
          </Pressable>
          <AppText size={20} weight="800" color={Colors.primary}>
            Thông báo
          </AppText>
        </View>
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: tabInset }]}>
          {notifications.length === 0 ? (
            <AppText color={Colors.textSecondary}>Chưa có thông báo.</AppText>
          ) : (
            notifications.map((item) => (
              <Pressable
                key={item.id}
                style={styles.card}
                onPress={() => {
                  if (item.deepLink?.startsWith('/')) router.push(item.deepLink as never);
                }}
                accessibilityRole="button">
                <AppText weight="700">{item.title}</AppText>
                <AppText size={13} color={Colors.textSecondary}>
                  {item.body}
                </AppText>
                <AppText size={11} color={Colors.textMuted}>
                  {new Date(item.createdAt).toLocaleString('vi-VN')}
                </AppText>
              </Pressable>
            ))
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: { flex: 1, width: '100%', maxWidth: Layout.maxContentWidth, alignSelf: 'center', padding: Spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: Spacing.md },
  list: { gap: 10, paddingBottom: 24 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
  },
});
