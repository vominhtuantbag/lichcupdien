import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminAlert, AdminButton, AdminCard, AdminField } from '@/components/admin/AdminUi';
import { AppText } from '@/components/ui/AppText';
import { Env } from '@/config/env';
import {
  MAX_FAVORITE_LOCATIONS,
  MAX_FAVORITE_LOCATIONS_FREE,
  MAX_FAVORITE_LOCATIONS_VIP,
} from '@/config/favorites';
import { Colors, Spacing } from '@/config/theme';
import type { AdminSession } from '@/services/adminAuth';
import { lookupDeviceRecords, readSupabaseTable, type TableReadResult } from '@/services/adminData';

function summarizeRow(row: Record<string, unknown>): string {
  return Object.entries(row)
    .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(' · ');
}

export function AdminUsersPanel({ session }: { session: AdminSession }) {
  const [deviceId, setDeviceId] = useState('');
  const [deviceResult, setDeviceResult] = useState<TableReadResult | null>(null);
  const [tokenResult, setTokenResult] = useState<TableReadResult | null>(null);
  const [listResult, setListResult] = useState<TableReadResult | null>(null);
  const [busy, setBusy] = useState(false);

  const lookup = async () => {
    if (!deviceId.trim()) return;
    setBusy(true);
    const result = await lookupDeviceRecords(deviceId, session);
    setDeviceResult(result.device);
    setTokenResult(result.tokens);
    setBusy(false);
  };

  const loadRecent = async () => {
    setBusy(true);
    setListResult(await readSupabaseTable('device_states', session, 'select=device_id,updated_at&order=updated_at.desc&limit=20'));
    setBusy(false);
  };

  return (
    <View style={styles.stack}>
      <AdminCard>
        <AppText size={18} weight="800">
          Người dùng & Gói VIP
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Tra cứu thiết bị bằng anon key / phiên đăng nhập. Nếu RLS chặn đọc, dùng hướng dẫn bên dưới thay vì service role trên client.
        </AppText>
      </AdminCard>

      <AdminCard>
        <AppText weight="800">Hạn mức mặc định</AppText>
        <AppText size={14}>Free {MAX_FAVORITE_LOCATIONS_FREE}/{MAX_FAVORITE_LOCATIONS_FREE}</AppText>
        <AppText size={14}>VIP {MAX_FAVORITE_LOCATIONS_VIP}/{MAX_FAVORITE_LOCATIONS_VIP}</AppText>
        <AppText size={13} color={Colors.textSecondary}>
          App hiện đang áp dụng hạn mức {MAX_FAVORITE_LOCATIONS}/{MAX_FAVORITE_LOCATIONS} (gói miễn phí).
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Cache TTL lịch cúp: {Env.evnspcCacheTtlMs} ms
        </AppText>
      </AdminCard>

      <AdminCard>
        <AdminField
          label="device_id"
          value={deviceId}
          onChangeText={setDeviceId}
          placeholder="UUID thiết bị"
          autoCapitalize="none"
        />
        <View style={styles.row}>
          <AdminButton label={busy ? 'Đang tra…' : 'Tra cứu'} onPress={() => void lookup()} disabled={busy} />
          <AdminButton label="Xem 20 thiết bị gần đây" tone="ghost" onPress={() => void loadRecent()} disabled={busy} />
        </View>
      </AdminCard>

      {deviceResult && !deviceResult.ok ? <AdminAlert tone="warn" text={deviceResult.message} /> : null}
      {tokenResult && !tokenResult.ok ? <AdminAlert tone="warn" text={tokenResult.message} /> : null}
      {listResult && !listResult.ok ? <AdminAlert tone="warn" text={listResult.message} /> : null}

      {deviceResult?.ok ? (
        <AdminCard>
          <AppText weight="800">device_states</AppText>
          {deviceResult.rows.length ? (
            deviceResult.rows.map((row, index) => (
              <AppText key={index} size={12} color={Colors.textSecondary}>
                {summarizeRow(row)}
              </AppText>
            ))
          ) : (
            <AppText size={13} color={Colors.textSecondary}>
              Không có bản ghi khớp device_id.
            </AppText>
          )}
        </AdminCard>
      ) : null}

      {tokenResult?.ok ? (
        <AdminCard>
          <AppText weight="800">push_tokens</AppText>
          {tokenResult.rows.length ? (
            tokenResult.rows.map((row, index) => (
              <AppText key={index} size={12} color={Colors.textSecondary}>
                {summarizeRow(row)}
              </AppText>
            ))
          ) : (
            <AppText size={13} color={Colors.textSecondary}>
              Không có push token khớp, hoặc bảng không có cột device_id.
            </AppText>
          )}
        </AdminCard>
      ) : null}

      {listResult?.ok ? (
        <AdminCard>
          <AppText weight="800">Thiết bị gần đây ({listResult.count ?? listResult.rows.length})</AppText>
          {listResult.rows.map((row, index) => (
            <AppText key={index} size={12} color={Colors.textSecondary}>
              {summarizeRow(row)}
            </AppText>
          ))}
        </AdminCard>
      ) : null}

      <AdminCard>
        <AppText weight="800">Nếu RLS chặn anon read</AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Giữ SUPABASE_SERVICE_ROLE_KEY trên GitHub Actions. Có thể mở policy SELECT cho role authenticated đúng email admin,
          hoặc tạo Edge Function nội bộ. Không dán service role vào Expo Web / Vercel client.
        </AppText>
      </AdminCard>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
