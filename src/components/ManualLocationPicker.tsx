import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';
import { WARD_OPTIONS } from '@/config/wards';
import { useAppStore } from '@/store/appStore';

export function ManualLocationPicker() {
  const visible = useAppStore((s) => s.locationPickerVisible);
  const setVisible = useAppStore((s) => s.setLocationPickerVisible);
  const chooseManualLocation = useAppStore((s) => s.chooseManualLocation);
  const currentWard = useAppStore((s) => s.location.ward);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <AppText size={18} weight="700" color={Colors.primary}>
            Chọn phường/xã
          </AppText>
          <AppText size={13} color={Colors.textSecondary} style={styles.hint}>
            Dùng khi chưa cấp quyền GPS hoặc đang chạy trên Web.
          </AppText>
          <ScrollView style={styles.list}>
            {WARD_OPTIONS.map((item) => {
              const active = item.ward === currentWard;
              return (
                <Pressable
                  key={item.ward}
                  style={[styles.row, active && styles.rowActive]}
                  onPress={() => void chooseManualLocation(item.ward)}>
                  <AppText weight={active ? '700' : '500'} color={active ? Colors.primary : Colors.text}>
                    {item.ward}
                  </AppText>
                  <AppText size={12} color={Colors.textSecondary}>
                    {item.city}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable onPress={() => setVisible(false)} style={styles.close}>
            <AppText color={Colors.primary} weight="600">
              Đóng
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
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: Spacing.xl,
    maxHeight: '75%',
  },
  hint: {
    marginTop: 6,
    marginBottom: Spacing.md,
  },
  list: {
    maxHeight: 360,
  },
  row: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: 2,
  },
  rowActive: {
    backgroundColor: '#F0F5FB',
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: Radius.sm,
  },
  close: {
    alignItems: 'center',
    paddingTop: Spacing.md,
  },
});
