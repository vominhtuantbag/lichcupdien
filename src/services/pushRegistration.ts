import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { Env } from '@/config/env';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_CHANNEL_LABELS,
  type NotificationSettings,
} from '@/config/notificationSettings';
import type { Facility } from '@/types';
import { visibleFavoriteLocations } from '@/config/favorites';

const CHANNEL_IMPORTANCE: Record<(typeof NOTIFICATION_CHANNELS)[number], number> = {
  outage: 5,
  weather: 4,
  tips: 3,
  promo: 3,
};

export async function setupNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const channel of NOTIFICATION_CHANNELS) {
    try {
      await Notifications.setNotificationChannelAsync(channel, {
        name: NOTIFICATION_CHANNEL_LABELS[channel],
        importance: CHANNEL_IMPORTANCE[channel],
      });
    } catch {
      // kênh không hỗ trợ trên nền tảng này
    }
  }
}

export async function syncPushTokenToSupabase(
  token: string | null,
  facilities: Facility[],
  settings: NotificationSettings,
): Promise<void> {
  if (!token || token === 'web-notification' || token === 'local-only') return;
  if (!Env.supabaseUrl || !Env.supabaseAnonKey) return;

  const units = visibleFavoriteLocations(facilities)
    .map((item) => item.unitName || item.ward)
    .filter(Boolean);

  try {
    await fetch(`${Env.supabaseUrl}/rest/v1/push_tokens`, {
      method: 'POST',
      headers: {
        apikey: Env.supabaseAnonKey,
        Authorization: `Bearer ${Env.supabaseAnonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        token,
        platform: Platform.OS,
        units,
        channels: settings.channels,
        hot_threshold: settings.hotThresholdC,
        cold_threshold: settings.coldThresholdC,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch {
    // thiếu bảng / mạng không chặn app
  }
}
