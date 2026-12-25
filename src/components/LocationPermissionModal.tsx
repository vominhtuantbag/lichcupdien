import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';
import { useAppStore } from '@/store/appStore';

export function LocationPermissionModal() {
  const visible = useAppStore((s) => s.gpsModalVisible);
  const requestGps = useAppStore((s) => s.requestGps);
  const skipGps = useAppStore((s) => s.skipGps);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <AppText size={18} weight="700" color={Colors.primary}>
            Bật vị trí để xem lịch cúp
          </AppText>
          <AppText size={14} color={Colors.textSecondary} style={styles.body}>
            Ứng dụng cần GPS để xác định phường/xã hiện tại (ví dụ Phường Tịnh Biên) và lấy thời tiết,
            lịch ngừng cung cấp điện phù hợp. Trên Web bạn cũng có thể chọn tay nếu trình duyệt chặn vị trí.
          </AppText>
          <Pressable style={styles.primaryBtn} onPress={() => void requestGps()}>
            <AppText color="#fff" weight="700">
              Cho phép vị trí
            </AppText>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={() => void skipGps()}>
            <AppText color={Colors.primary} weight="600">
              Chọn phường/xã thủ công
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  body: {
    lineHeight: 20,
  },
  primaryBtn: {
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.md,
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: Spacing.sm,
  },
  secondaryBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
});
