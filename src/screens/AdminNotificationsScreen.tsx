import { BackButton } from '@/components/ui/BackButton';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';

const ADMIN_HTML = '/admin/notifications-scheduler.html';

/** Màn hình nội bộ — không gắn vào menu người dùng. */
export function AdminNotificationsScreen() {
  const openTool = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(ADMIN_HTML, '_blank', 'noopener,noreferrer');
      return;
    }
    void Linking.openURL(ADMIN_HTML);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <BackButton label="Quay lại" icon="arrow-back" size={16} hitSlop={8} />
        <AppText size={20} weight="800" color={Colors.primary}>
          Admin · Lên lịch thông báo
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Chỉ dùng nội bộ. Không hiện trong menu người dùng. Tạo JSON hàng đợi rồi cập nhật
          `notifications-queue.json` lên nhánh `data` trên GitHub.
        </AppText>
        <Pressable style={styles.btn} onPress={openTool} accessibilityRole="button">
          <AppText color={Colors.white} weight="700">
            Mở công cụ notifications-scheduler.html
          </AppText>
        </Pressable>
        <AppText size={12} color={Colors.textMuted}>
          File gốc: admin/notifications-scheduler.html
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  btn: {
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
  },
});
