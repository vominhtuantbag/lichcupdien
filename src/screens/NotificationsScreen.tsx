import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import { useAppStore } from '@/store/appStore';

export function NotificationsScreen() {
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationsRead = useAppStore((s) => s.markNotificationsRead);
  const tabInset = useTabBarInset();

  useEffect(() => {
    void markNotificationsRead();
  }, [markNotificationsRead]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <AppText size={20} weight="800" color={Colors.primary} style={styles.title}>
          Thông báo
        </AppText>
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: tabInset }]}>
          {notifications.length === 0 ? (
            <AppText color={Colors.textSecondary}>Chưa có thông báo.</AppText>
          ) : (
            notifications.map((item) => (
              <View key={item.id} style={styles.card}>
                <AppText weight="700">{item.title}</AppText>
                <AppText size={13} color={Colors.textSecondary}>
                  {item.body}
                </AppText>
                <AppText size={11} color={Colors.textMuted}>
                  {new Date(item.createdAt).toLocaleString('vi-VN')}
                </AppText>
              </View>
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
  title: { marginBottom: Spacing.md },
  list: { gap: 10, paddingBottom: 24 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
  },
});
