/**
 * Banner trang chủ — 5 item, dễ chỉnh sửa từ xa.
 *
 * Thứ tự ưu tiên:
 * 1. Cache AsyncStorage còn TTL
 * 2. Remote JSON tại EXPO_PUBLIC_BANNER_JSON_URL (GitHub Raw / Supabase / Firebase)
 * 3. Fallback src/config/defaultBanners.ts
 *
 * Định dạng JSON: xem public/banners.example.json
 */
import { DEFAULT_BANNERS } from '@/config/defaultBanners';
import { Env } from '@/config/env';
import { fetchJson, readCache, writeCache } from '@/services/cache';
import type { BannerItem } from '@/types';

const CACHE_KEY = 'banners';

function normalizeBanner(raw: Partial<BannerItem>, index: number): BannerItem | null {
  if (!raw.title || !raw.link) return null;
  const linkType: BannerItem['linkType'] =
    raw.linkType ?? (raw.link.startsWith('http') ? 'external' : 'internal');
  return {
    id: raw.id || `remote-${index + 1}`,
    title: raw.title,
    subtitle: raw.subtitle || '',
    imageUrl: raw.imageUrl,
    accent: raw.accent,
    link: raw.link,
    linkType,
    enabled: raw.enabled !== false,
    order: typeof raw.order === 'number' ? raw.order : index,
  };
}

function sortBanners(items: BannerItem[]): BannerItem[] {
  return [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function visibleBanners(items: BannerItem[]): BannerItem[] {
  return sortBanners(items).filter((item) => item.enabled !== false);
}

function ensureFive(items: BannerItem[]): BannerItem[] {
  if (items.length >= 5) return items.slice(0, 5);
  const merged = [...items];
  for (const fallback of DEFAULT_BANNERS) {
    if (merged.length >= 5) break;
    if (!merged.some((item) => item.id === fallback.id)) merged.push(fallback);
  }
  return merged.slice(0, 5);
}

export async function getBanners(): Promise<BannerItem[]> {
  const cached = await readCache<BannerItem[]>(CACHE_KEY);
  if (cached?.length) return visibleBanners(ensureFive(cached));

  if (Env.bannerJsonUrl) {
    try {
      const payload = await fetchJson<BannerItem[] | { banners: BannerItem[] }>(Env.bannerJsonUrl);
      const list = Array.isArray(payload) ? payload : payload.banners;
      const normalized = (list ?? [])
        .map((item, index) => normalizeBanner(item, index))
        .filter((item): item is BannerItem => item !== null);
      if (normalized.length) {
        const five = ensureFive(sortBanners(normalized));
        await writeCache(CACHE_KEY, five, Env.bannerCacheTtlMs);
        return visibleBanners(five);
      }
    } catch {
      // Remote lỗi → fallback local
    }
  }

  return DEFAULT_BANNERS;
}

export function getBannerById(id: string, banners: BannerItem[]): BannerItem | undefined {
  return banners.find((item) => item.id === id);
}
