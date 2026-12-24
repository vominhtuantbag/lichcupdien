import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing, Type } from '@/config/theme';

const HOTLINES = [
  { label: 'CSKH', display: '1558', tel: '1558' },
  { label: 'Tổng đài', display: '1900 1006', tel: '19001006' },
  { label: 'Sự cố', display: '1900 9000', tel: '19009000' },
] as const;

export function EvnspcHotlineCard() {
  const [copied, setCopied] = useState<string | null>(null);
  const isWeb = Platform.OS === 'web';

  const onPress = async (tel: string, display: string) => {
    if (isWeb) {
      await Clipboard.setStringAsync(tel);
      setCopied(display);
      return;
    }
    await Linking.openURL(`tel:${tel}`);
  };

  return (
    <View style={styles.card}>
      <AppText size={Type.caption} weight="700" color={Colors.primary}>
        Tổng đài hỗ trợ EVNSPC
      </AppText>
      <View style={styles.row}>
        {HOTLINES.map((item) => (
          <Pressable
            key={item.tel}
            style={styles.chip}
            onPress={() => void onPress(item.tel, item.display)}
            accessibilityRole="button"
            accessibilityLabel={isWeb ? `Sao chép ${item.display}` : `Gọi ${item.display}`}>
            <AppText size={Type.micro} color={Colors.textMuted}>
              {item.label}
            </AppText>
            <AppText size={Type.caption} weight="800" color={Colors.primary} tabular>
              {item.display}
            </AppText>
          </Pressable>
        ))}
      </View>
      {isWeb ? (
        <AppText size={Type.micro} color={Colors.textMuted}>
          {copied ? `Đã sao chép ${copied}` : 'Trên Web, bấm số để sao chép.'}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  chip: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
});
