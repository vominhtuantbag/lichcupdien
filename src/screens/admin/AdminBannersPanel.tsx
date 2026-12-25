import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { AdminButton, AdminCard, AdminChip, AdminField } from '@/components/admin/AdminUi';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';
import { bannerExportFile, loadAdminBanners } from '@/services/adminData';
import type { BannerItem } from '@/types';
import { copyJson, downloadJsonFile } from '@/utils/adminDownload';

export function AdminBannersPanel() {
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [active, setActive] = useState(0);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next = await loadAdminBanners();
      if (!cancelled) setBanners(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const exportFile = useMemo(() => bannerExportFile(banners), [banners]);
  const enabled = banners.filter((item) => item.enabled !== false);

  const update = (index: number, patch: Partial<BannerItem>) => {
    setBanners((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  const move = (index: number, direction: -1 | 1) => {
    setBanners((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((banner, order) => ({ ...banner, order }));
    });
  };

  return (
    <View style={styles.stack}>
      <AdminCard>
        <AppText size={18} weight="800">
          Banner
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Quản lý 5 banner trượt ngang. Xuất JSON rồi cập nhật file cấu hình / EXPO_PUBLIC_BANNER_JSON_URL.
        </AppText>
        <View style={styles.row}>
          <AdminButton label="Xuất JSON" onPress={() => void downloadJsonFile('banners.json', exportFile)} />
          <AdminButton
            label="Copy JSON"
            tone="ghost"
            onPress={() => {
              void copyJson(exportFile).then(() => setMessage('Đã copy JSON banner.'));
            }}
          />
        </View>
        {message ? (
          <AppText size={13} color={Colors.textSecondary}>
            {message}
          </AppText>
        ) : null}
      </AdminCard>

      <AdminCard>
        <AppText weight="800">Xem trước Peeking Carousel</AppText>
        <View style={styles.peekStage}>
          {[-1, 0, 1].map((offset) => {
            const list = enabled.length ? enabled : banners;
            if (!list.length) return null;
            const index = (active + offset + list.length) % list.length;
            const item = list[index];
            const isActive = offset === 0;
            return (
              <View
                key={`${item.id}-${offset}`}
                style={[styles.peekCard, isActive ? styles.peekActive : styles.peekSide, { backgroundColor: item.accent || Colors.primary }]}
              >
                {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.peekImage} /> : null}
                <AppText size={isActive ? 14 : 11} weight="800" color={Colors.white} numberOfLines={2}>
                  {item.title}
                </AppText>
                {isActive ? (
                  <AppText size={11} color={Colors.white} numberOfLines={2}>
                    {item.subtitle}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </View>
        <View style={styles.row}>
          <AdminButton
            label="Trước"
            tone="ghost"
            onPress={() => setActive((value) => (enabled.length ? (value - 1 + enabled.length) % enabled.length : 0))}
          />
          <AdminButton
            label="Sau"
            tone="ghost"
            onPress={() => setActive((value) => (enabled.length ? (value + 1) % enabled.length : 0))}
          />
        </View>
      </AdminCard>

      {banners.map((banner, index) => (
        <AdminCard key={banner.id}>
          <AppText weight="800">Banner {index + 1}</AppText>
          <AdminField label="Tiêu đề" value={banner.title} onChangeText={(title) => update(index, { title })} />
          <AdminField label="Phụ đề" value={banner.subtitle} onChangeText={(subtitle) => update(index, { subtitle })} />
          <AdminField
            label="Ảnh URL"
            value={banner.imageUrl || ''}
            onChangeText={(imageUrl) => update(index, { imageUrl })}
          />
          <AdminField label="Link đích" value={banner.link} onChangeText={(link) => update(index, { link })} />
          <View style={styles.row}>
            <AdminChip
              label={banner.enabled === false ? 'Đang tắt' : 'Đang bật'}
              active={banner.enabled !== false}
              onPress={() => update(index, { enabled: banner.enabled === false })}
            />
            <AdminButton label="Lên" tone="ghost" onPress={() => move(index, -1)} />
            <AdminButton label="Xuống" tone="ghost" onPress={() => move(index, 1)} />
          </View>
        </AdminCard>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  peekStage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 140,
    overflow: 'hidden',
  },
  peekCard: {
    borderRadius: Radius.md,
    padding: 12,
    minHeight: 120,
    justifyContent: 'flex-end',
    gap: 6,
  },
  peekActive: {
    width: '72%',
  },
  peekSide: {
    width: '18%',
    opacity: 0.72,
  },
  peekImage: {
    ...StyleSheet.absoluteFill,
    borderRadius: Radius.md,
    opacity: 0.35,
  },
});
