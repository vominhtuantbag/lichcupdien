import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminButton, AdminCard, AdminChip, AdminField } from '@/components/admin/AdminUi';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';
import { loadNotificationsQueue, queueExportFile, toPlus7 } from '@/services/adminData';
import { storageGetJson, storageSetJson } from '@/services/storage';
import type {
  NotificationAudience,
  NotificationPriority,
  NotificationQueueStatus,
  ScheduledNotification,
} from '@/types/notification';
import { copyJson, downloadJsonFile } from '@/utils/adminDownload';

const STORAGE_KEY = 'lcd.admin.notificationsQueue';
const UNIT_OPTIONS = ['An Giang', 'Tịnh Biên', 'Thới Sơn', 'Châu Đốc'];

function defaultLocalDateTime(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function AdminNotificationsPanel() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [units, setUnits] = useState<string[]>([]);
  const [audience, setAudience] = useState<NotificationAudience>('all');
  const [priority, setPriority] = useState<NotificationPriority>('normal');
  const [scheduledLocal, setScheduledLocal] = useState(defaultLocalDateTime());
  const [status, setStatus] = useState<Extract<NotificationQueueStatus, 'draft' | 'scheduled'>>('scheduled');
  const [deepLink, setDeepLink] = useState('/search');
  const [items, setItems] = useState<ScheduledNotification[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void (async () => {
      const local = await storageGetJson<{ items: ScheduledNotification[] }>(STORAGE_KEY);
      if (local?.items?.length) {
        setItems(local.items);
        return;
      }
      const remote = await loadNotificationsQueue();
      setItems(remote.items);
    })();
  }, []);

  const persist = async (next: ScheduledNotification[]) => {
    setItems(next);
    await storageSetJson(STORAGE_KEY, queueExportFile(next));
  };

  const previewUnits = units.length ? units.join(', ') : 'Tất cả';
  const exportFile = useMemo(() => queueExportFile(items), [items]);

  const addItem = async () => {
    if (!title.trim() || !body.trim() || !scheduledLocal) {
      setMessage('Cần tiêu đề, nội dung và thời gian gửi.');
      return;
    }
    const next: ScheduledNotification = {
      id: `ntf-${Date.now()}`,
      title: title.trim(),
      body: body.trim(),
      targetUnits: units,
      audience,
      priority,
      scheduledAt: toPlus7(scheduledLocal),
      deepLink: deepLink.trim() || '/',
      status,
    };
    await persist([...items, next]);
    setMessage('Đã thêm vào hàng đợi.');
  };

  return (
    <View style={styles.stack}>
      <AdminCard>
        <AppText size={18} weight="800">
          Thông báo & Lịch gửi
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Tạo notifications-queue.json rồi cập nhật lên nhánh data. Client không dùng GitHub PAT.
        </AppText>
      </AdminCard>

      <AdminCard>
        <AdminField label="Tiêu đề" value={title} onChangeText={setTitle} maxLength={80} />
        <AdminField label="Nội dung" value={body} onChangeText={setBody} maxLength={240} multiline />
        <AppText size={12} weight="700" color={Colors.textSecondary}>
          Đơn vị áp dụng
        </AppText>
        <View style={styles.chips}>
          <AdminChip label="Tất cả" active={units.length === 0} onPress={() => setUnits([])} />
          {UNIT_OPTIONS.map((unit) => (
            <AdminChip
              key={unit}
              label={unit}
              active={units.includes(unit)}
              onPress={() =>
                setUnits((current) => (current.includes(unit) ? current.filter((item) => item !== unit) : [...current, unit]))
              }
            />
          ))}
        </View>
        <AppText size={12} weight="700" color={Colors.textSecondary}>
          Đối tượng
        </AppText>
        <View style={styles.chips}>
          {(['all', 'free', 'vip'] as const).map((value) => (
            <AdminChip key={value} label={value} active={audience === value} onPress={() => setAudience(value)} />
          ))}
        </View>
        <AppText size={12} weight="700" color={Colors.textSecondary}>
          Mức độ ưu tiên
        </AppText>
        <View style={styles.chips}>
          {(['low', 'normal', 'urgent'] as const).map((value) => (
            <AdminChip key={value} label={value} active={priority === value} onPress={() => setPriority(value)} />
          ))}
        </View>
        <AdminField
          label="Giờ gửi (+07:00)"
          value={scheduledLocal}
          onChangeText={setScheduledLocal}
          placeholder="2026-12-25T08:00"
        />
        <AdminField label="Deep link" value={deepLink} onChangeText={setDeepLink} placeholder="/search" />
        <AppText size={12} weight="700" color={Colors.textSecondary}>
          Trạng thái
        </AppText>
        <View style={styles.chips}>
          <AdminChip label="draft" active={status === 'draft'} onPress={() => setStatus('draft')} />
          <AdminChip label="scheduled" active={status === 'scheduled'} onPress={() => setStatus('scheduled')} />
        </View>
        <View style={styles.row}>
          <AdminButton label="Thêm vào hàng đợi" onPress={() => void addItem()} />
          <AdminButton
            label="Tải file notifications-queue.json"
            tone="ghost"
            onPress={() => void downloadJsonFile('notifications-queue.json', exportFile)}
          />
          <AdminButton
            label="Copy JSON"
            tone="ghost"
            onPress={() => {
              void copyJson(exportFile).then(() => setMessage('Đã copy JSON.'));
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
        <AppText weight="800">Xem trước card thông báo</AppText>
        <View style={styles.preview}>
          <AppText size={12} color={Colors.textMuted}>
            Lịch Cúp Điện · bây giờ
          </AppText>
          <AppText weight="800">{title.trim() || 'Tiêu đề thông báo'}</AppText>
          <AppText size={13} color={Colors.textSecondary}>
            {body.trim() || 'Nội dung thông báo sẽ hiện ở đây.'}
          </AppText>
          <AppText size={12} color={Colors.primary} weight="700">
            {audience} · {priority} · {previewUnits}
          </AppText>
        </View>
      </AdminCard>

      {items.map((item, index) => (
        <AdminCard key={item.id}>
          <AppText weight="800">{item.title}</AppText>
          <AppText size={13} color={Colors.textSecondary}>
            {item.scheduledAt} · {item.status} · {item.targetUnits.length ? item.targetUnits.join(', ') : 'Tất cả'}
          </AppText>
          <AdminButton
            label="Xóa"
            tone="ghost"
            onPress={() => void persist(items.filter((_, itemIndex) => itemIndex !== index))}
          />
        </AdminCard>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preview: {
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
});
