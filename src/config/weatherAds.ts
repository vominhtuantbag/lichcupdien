import type { BannerItem } from '@/types';

export interface WeatherAdItem {
  id: string;
  title: string;
  subtitle: string;
  source: string;
  cta: string;
  accent: string;
  logoText: string;
  link: string;
  linkType: 'internal' | 'external';
}

/**
 * Quảng cáo màn hình Chi tiết Thời tiết.
 * Chỉnh file này để đổi nội dung; có thể thay bằng bannerService khi cần.
 */
export const WEATHER_INLINE_ADS: WeatherAdItem[] = [
  {
    id: 'weather-inline-1',
    title: 'Theo dõi cơ sở',
    subtitle: 'Gắn Nhà, Nhà ba mẹ, Công ty để nhận cảnh báo khi khu vực bị cúp điện.',
    source: 'Lịch Cúp Điện',
    cta: 'Xem chi tiết',
    accent: '#0F4C81',
    logoText: 'LCD',
    link: '/facilities',
    linkType: 'internal',
  },
  {
    id: 'weather-inline-2',
    title: 'Tra cứu lịch cúp',
    subtitle: 'Tìm lịch ngừng điện theo phường/xã chỉ trong vài giây.',
    source: 'Lịch Cúp Điện',
    cta: 'Xem chi tiết',
    accent: '#C9973B',
    logoText: 'EVN',
    link: '/search',
    linkType: 'internal',
  },
];

export const WEATHER_STICKY_AD: WeatherAdItem = {
  id: 'weather-sticky-1',
  title: 'Lịch Cúp Điện Miền Tây',
  subtitle: 'Cập nhật lịch EVNSPC theo phường/xã',
  source: 'Quảng cáo',
  cta: 'Theo dõi ngay',
  accent: '#0F4C81',
  logoText: 'LCD',
  link: '/facilities',
  linkType: 'internal',
};

export function weatherAdFromBanner(banner: BannerItem, index: number): WeatherAdItem {
  return {
    id: `banner-ad-${banner.id}`,
    title: banner.title,
    subtitle: banner.subtitle,
    source: 'Quảng cáo',
    cta: 'Xem chi tiết',
    accent: banner.accent || '#0F4C81',
    logoText: String(index + 1),
    link: banner.link,
    linkType: banner.linkType,
  };
}

/** Ưu tiên cấu hình weatherAds; nếu trống thì lấy từ banner Trang chủ. */
export function resolveWeatherAds(banners: BannerItem[] = []): {
  inline: WeatherAdItem[];
  sticky: WeatherAdItem;
} {
  const inline =
    WEATHER_INLINE_ADS.length >= 2
      ? WEATHER_INLINE_ADS.slice(0, 2)
      : banners.slice(0, 2).map(weatherAdFromBanner);
  const sticky = WEATHER_STICKY_AD.title
    ? WEATHER_STICKY_AD
    : banners[0]
      ? weatherAdFromBanner(banners[0], 0)
      : WEATHER_STICKY_AD;
  return { inline, sticky };
}
