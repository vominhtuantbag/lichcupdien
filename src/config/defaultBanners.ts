import type { BannerItem } from '@/types';

/**
 * 5 banner mặc định khi remote JSON chưa cấu hình hoặc tải thất bại.
 * Chỉnh sửa file này để đổi nội dung offline; production nên dùng EXPO_PUBLIC_BANNER_JSON_URL.
 */
export const DEFAULT_BANNERS: BannerItem[] = [
  {
    id: 'banner-1',
    title: 'LỊCH CÚP ĐIỆN MIỀN TÂY',
    subtitle: 'Cập nhật lịch ngừng, giảm cung cấp điện từ EVNSPC theo từng phường/xã.',
    accent: '#0F4C81',
    link: '/search',
    linkType: 'internal',
  },
  {
    id: 'banner-2',
    title: 'THEO DÕI CƠ SỞ',
    subtitle: 'Gắn Nhà, Nhà ba mẹ, Công ty để nhận cảnh báo khi khu vực bị cúp điện.',
    accent: '#C9973B',
    link: '/facilities',
    linkType: 'internal',
  },
  {
    id: 'banner-3',
    title: 'AN TOÀN KHI MẤT ĐIỆN',
    subtitle: 'Tắt thiết bị công suất lớn, dự phòng đèn pin và nguồn điện cho tủ lạnh.',
    accent: '#D9483B',
    link: 'https://cskh.evnspc.vn/',
    linkType: 'external',
  },
  {
    id: 'banner-4',
    title: 'THỜI TIẾT & LƯỚI ĐIỆN',
    subtitle: 'Nắng nóng, mưa dông có thể làm tăng nguy cơ sự cố lưới điện khu vực.',
    accent: '#0F4C81',
    link: 'https://www.windy.com/',
    linkType: 'external',
  },
  {
    id: 'banner-5',
    title: 'TRA CỨU NHANH',
    subtitle: 'Tìm lịch cúp theo phường Tịnh Biên, Thới Sơn, Châu Đốc chỉ trong vài giây.',
    accent: '#C9973B',
    link: '/search',
    linkType: 'internal',
  },
];
