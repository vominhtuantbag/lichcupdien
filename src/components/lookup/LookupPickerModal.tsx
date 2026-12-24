import { Modal, Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';

interface LookupPickerModalProps {
  visible: boolean;
  title: string;
  items: { id: string; label: string }[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function LookupPickerModal({
  visible,
  title,
  items,
  selectedId,
  onSelect,
  onClose,
}: LookupPickerModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => undefined}>
          <AppText weight="800" color={Colors.primary}>
            {title}
          </AppText>
          <ScrollView style={styles.list}>
            {items.map((item) => {
              const active = item.id === selectedId;
              return (
                <Pressable
                  key={item.id}
                  style={[styles.row, active && styles.rowActive]}
                  onPress={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}>
                  <AppText weight={active ? '700' : '500'} color={active ? Colors.primary : Colors.text}>
                    {item.label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    maxHeight: '72%',
    gap: Spacing.sm,
  },
  list: {
    maxHeight: 420,
  },
  row: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowActive: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.sm,
  },
});
