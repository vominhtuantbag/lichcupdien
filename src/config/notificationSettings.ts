/** Cài đặt kênh thông báo và ngưỡng nhiệt độ mặc định. */

export const NOTIFICATION_CHANNELS = ['outage', 'weather', 'tips', 'promo'] as const;

export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const DEFAULT_HOT_THRESHOLD_C = 36;
export const DEFAULT_COLD_THRESHOLD_C = 20;

export interface NotificationSettings {
  channels: Record<NotificationChannel, boolean>;
  hotThresholdC: number;
  coldThresholdC: number;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  channels: {
    outage: true,
    weather: true,
    tips: true,
    promo: true,
  },
  hotThresholdC: DEFAULT_HOT_THRESHOLD_C,
  coldThresholdC: DEFAULT_COLD_THRESHOLD_C,
};

export const NOTIFICATION_CHANNEL_LABELS: Record<NotificationChannel, string> = {
  outage: 'Cúp điện',
  weather: 'Thời tiết',
  tips: 'Mẹo sử dụng',
  promo: 'Tin khuyến mãi',
};

export function normalizeNotificationSettings(value: unknown): NotificationSettings {
  const raw = value && typeof value === 'object' ? (value as Partial<NotificationSettings>) : {};
  const channels = { ...DEFAULT_NOTIFICATION_SETTINGS.channels, ...(raw.channels ?? {}) };
  const hot = Number(raw.hotThresholdC);
  const cold = Number(raw.coldThresholdC);
  return {
    channels: {
      outage: channels.outage !== false,
      weather: channels.weather !== false,
      tips: channels.tips !== false,
      promo: channels.promo !== false,
    },
    hotThresholdC: Number.isFinite(hot) ? hot : DEFAULT_HOT_THRESHOLD_C,
    coldThresholdC: Number.isFinite(cold) ? cold : DEFAULT_COLD_THRESHOLD_C,
  };
}

export function channelFromNotificationId(id: string): NotificationChannel {
  if (id.startsWith('auto-outage-')) return 'outage';
  if (id.startsWith('auto-weather-')) return 'weather';
  if (id.startsWith('auto-tips-')) return 'tips';
  return 'promo';
}
