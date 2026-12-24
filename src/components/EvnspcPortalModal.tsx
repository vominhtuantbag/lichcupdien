import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { AppText } from '@/components/ui/AppText';
import { EVNSPC_PORTAL_URL } from '@/config/powerCompanies';
import { Colors, Spacing } from '@/config/theme';

interface EvnspcPortalModalProps {
  visible: boolean;
  onClose: () => void;
  url?: string;
}

/** WebView cổng CSKH EVNSPC trên iOS/Android. */
export function EvnspcPortalModal({ visible, onClose, url = EVNSPC_PORTAL_URL }: EvnspcPortalModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
            <Ionicons name="close" size={24} color={Colors.primary} />
          </Pressable>
          <AppText size={16} weight="800" color={Colors.primary} style={styles.title} numberOfLines={1}>
            Tra cứu EVNSPC
          </AppText>
        </View>
        {visible ? <WebView source={{ uri: url }} style={styles.web} startInLoadingState /> : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: { flex: 1 },
  web: { flex: 1 },
});
