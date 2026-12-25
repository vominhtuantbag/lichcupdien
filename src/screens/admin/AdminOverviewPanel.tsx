import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminAlert, AdminButton, AdminCard } from '@/components/admin/AdminUi';
import { AppText } from '@/components/ui/AppText';
import { Colors, Spacing } from '@/config/theme';
import type { AdminSession } from '@/services/adminAuth';
import {
  formatSnapshotTime,
  isSnapshotStale,
  loadNotificationsSnapshot,
  loadOutageSnapshot,
  readSupabaseTable,
} from '@/services/adminData';

export function AdminOverviewPanel({ session }: { session: AdminSession }) {
  const [loading, setLoading] = useState(true);
  const [outageUpdatedAt, setOutageUpdatedAt] = useState('');
  const [outageCount, setOutageCount] = useState(0);
  const [notifUpdatedAt, setNotifUpdatedAt] = useState('');
  const [notifCount, setNotifCount] = useState(0);
  const [deviceCount, setDeviceCount] = useState<number | null>(null);
  const [tokenCount, setTokenCount] = useState<number | null>(null);
  const [deviceMessage, setDeviceMessage] = useState('');
  const [tokenMessage, setTokenMessage] = useState('');
  const [error, setError] = useState('');

  const applyOverview = useCallback(async () => {
    try {
      const [outages, notifications, devices, tokens] = await Promise.all([
        loadOutageSnapshot(),
        loadNotificationsSnapshot(),
        readSupabaseTable('device_states', session, 'select=device_id&limit=1'),
        readSupabaseTable('push_tokens', session, 'select=*&limit=1'),
      ]);
      setOutageUpdatedAt(outages.updatedAt);
      setOutageCount(outages.items.length);
      setNotifUpdatedAt(notifications.updatedAt);
      setNotifCount(notifications.items.length);
      setDeviceCount(devices.count);
      setTokenCount(tokens.count);
      setDeviceMessage(devices.message);
      setTokenMessage(tokens.message);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được tổng quan.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  const reload = () => {
    setLoading(true);
    void applyOverview();
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [outages, notifications, devices, tokens] = await Promise.all([
          loadOutageSnapshot(),
          loadNotificationsSnapshot(),
          readSupabaseTable('device_states', session, 'select=device_id&limit=1'),
          readSupabaseTable('push_tokens', session, 'select=*&limit=1'),
        ]);
        if (cancelled) return;
        setOutageUpdatedAt(outages.updatedAt);
        setOutageCount(outages.items.length);
        setNotifUpdatedAt(notifications.updatedAt);
        setNotifCount(notifications.items.length);
        setDeviceCount(devices.count);
        setTokenCount(tokens.count);
        setDeviceMessage(devices.message);
        setTokenMessage(tokens.message);
        setError('');
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Không tải được tổng quan.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const outageEmpty = outageCount === 0;
  const outageStale = isSnapshotStale(outageUpdatedAt);
  const notifStale = isSnapshotStale(notifUpdatedAt);

  return (
    <View style={styles.stack}>
      <AdminCard>
        <AppText size={18} weight="800">
          Tổng quan
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Snapshot lịch cúp đồng bộ lúc 00:00 hằng ngày. Cảnh báo nếu file rỗng hoặc trễ hơn 24 giờ.
        </AppText>
        <AdminButton label={loading ? 'Đang tải…' : 'Làm mới'} tone="ghost" onPress={() => void reload()} />
      </AdminCard>

      {error ? <AdminAlert tone="danger" text={error} /> : null}
      {outageEmpty ? <AdminAlert tone="danger" text="Snapshot lịch cúp đang rỗng." /> : null}
      {!outageEmpty && outageStale ? (
        <AdminAlert tone="warn" text="outages-latest.json đã trễ hơn 24 giờ." />
      ) : null}
      {notifStale ? <AdminAlert tone="warn" text="notifications-latest.json đã trễ hơn 24 giờ hoặc chưa có mốc thời gian." /> : null}

      <View style={styles.grid}>
        <AdminCard>
          <AppText size={12} color={Colors.textMuted} weight="700">
            outages-latest.json
          </AppText>
          <AppText size={20} weight="800">
            {outageCount} bản ghi
          </AppText>
          <AppText size={13} color={Colors.textSecondary}>
            updatedAt: {formatSnapshotTime(outageUpdatedAt)}
          </AppText>
        </AdminCard>
        <AdminCard>
          <AppText size={12} color={Colors.textMuted} weight="700">
            notifications-latest.json
          </AppText>
          <AppText size={20} weight="800">
            {notifCount} thông báo
          </AppText>
          <AppText size={13} color={Colors.textSecondary}>
            updatedAt: {formatSnapshotTime(notifUpdatedAt)}
          </AppText>
        </AdminCard>
        <AdminCard>
          <AppText size={12} color={Colors.textMuted} weight="700">
            device_states
          </AppText>
          <AppText size={20} weight="800">
            {deviceCount ?? '—'}
          </AppText>
          <AppText size={13} color={Colors.textSecondary}>
            {deviceMessage || 'Đang kiểm tra kết nối Supabase'}
          </AppText>
        </AdminCard>
        <AdminCard>
          <AppText size={12} color={Colors.textMuted} weight="700">
            push_tokens
          </AppText>
          <AppText size={20} weight="800">
            {tokenCount ?? '—'}
          </AppText>
          <AppText size={13} color={Colors.textSecondary}>
            {tokenMessage || 'Đang kiểm tra kết nối Supabase'}
          </AppText>
        </AdminCard>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  grid: { gap: Spacing.md },
});
