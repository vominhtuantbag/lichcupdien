import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Colors, Spacing } from '@/config/theme';
import { getBannerById } from '@/services/bannerService';
import { useAppStore } from '@/store/appStore';

export function BannerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const banners = useAppStore((s) => s.banners);
  const banner = getBannerById(String(id ?? ''), banners);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.phone}>
        <Pressable onPress={() => router.back()}>
          <AppText color={Colors.primary} weight="600">
            ← Quay lại
          </AppText>
        </Pressable>
        <AppText size={20} weight="800" color={Colors.primary}>
          {banner?.title ?? 'Banner'}
        </AppText>
        <AppText color={Colors.textSecondary}>{banner?.subtitle ?? 'Không tìm thấy nội dung banner.'}</AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', padding: Spacing.lg, gap: 12 },
});
