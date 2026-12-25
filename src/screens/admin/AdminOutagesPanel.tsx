import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AdminAlert, AdminButton, AdminCard, AdminChip, AdminField } from '@/components/admin/AdminUi';
import { AppText } from '@/components/ui/AppText';
import { SEED_POWER_COMPANIES, SEED_POWER_UNITS } from '@/config/powerCompanies';
import { Colors, Spacing } from '@/config/theme';
import {
  SYNC_OUTAGES_ACTIONS_URL,
  loadOutageSnapshot,
  type OutageSnapshotPayload,
} from '@/services/adminData';
import { downloadJsonFile } from '@/utils/adminDownload';
import { hoChiMinhIsoDate } from '@/utils/date';
import { normalizeUnitKey } from '@/utils/normalize';
import { getOutagePhase } from '@/utils/outage';
import type { OutageSlot } from '@/types';

type StatusFilter = 'all' | 'upcoming' | 'today';

function matchesText(value: string | undefined, query: string): boolean {
  if (!query.trim()) return true;
  return normalizeUnitKey(value).includes(normalizeUnitKey(query));
}

export function AdminOutagesPanel() {
  const [snapshot, setSnapshot] = useState<OutageSnapshotPayload | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState('');
  const [unit, setUnit] = useState('');
  const [ward, setWard] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');

  const reload = useCallback(async () => {
    try {
      const next = await loadOutageSnapshot();
      setSnapshot(next);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được outages-latest.json');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const next = await loadOutageSnapshot();
        if (cancelled) return;
        setSnapshot(next);
        setError('');
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Không tải được outages-latest.json');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const companies = useMemo(() => {
    const fromData = (snapshot?.items ?? [])
      .map((item) => item.companyName)
      .filter((value): value is string => Boolean(value));
    return [...new Set([...SEED_POWER_COMPANIES.map((item) => item.name), ...fromData])];
  }, [snapshot]);

  const units = useMemo(() => {
    const selectedCompany = SEED_POWER_COMPANIES.find((item) => matchesText(item.name, company));
    const fromSeed = SEED_POWER_UNITS.filter(
      (item) => !company || item.companyId === selectedCompany?.id || matchesText(item.name, company),
    );
    const fromData = (snapshot?.items ?? [])
      .filter((item) => !company || matchesText(item.companyName, company))
      .map((item) => item.unitName)
      .filter((value): value is string => Boolean(value));
    return [...new Set([...fromSeed.map((item) => item.name), ...fromData])];
  }, [company, snapshot]);

  const today = hoChiMinhIsoDate();
  const filtered = useMemo(() => {
    const items = snapshot?.items ?? [];
    return items.filter((item) => {
      const haystack = `${item.companyName ?? ''} ${item.unitName ?? ''} ${item.ward} ${item.area}`;
      if (query && !matchesText(haystack, query)) return false;
      if (company && !matchesText(item.companyName, company)) return false;
      if (unit && !matchesText(item.unitName, unit) && !matchesText(item.ward, unit)) return false;
      if (ward && !matchesText(`${item.ward} ${item.area}`, ward)) return false;
      if (status === 'today' && item.date !== today) return false;
      if (status === 'upcoming' && getOutagePhase(item) !== 'upcoming') return false;
      return true;
    });
  }, [company, query, snapshot, status, today, unit, ward]);

  const download = async () => {
    if (!snapshot) return;
    await downloadJsonFile('outages-latest.json', snapshot);
  };

  return (
    <View style={styles.stack}>
      <AdminCard>
        <AppText size={18} weight="800">
          Lịch cúp điện
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Dữ liệu đọc từ outages-latest.json. Khi có lịch đột xuất, chạy tay workflow sync-outages.yml.
        </AppText>
        <View style={styles.row}>
          <AdminButton label="Tải snapshot mới" onPress={() => void reload()} />
          <AdminButton label="Tải file JSON" tone="ghost" onPress={() => void download()} />
          <AdminButton
            label="Mở GitHub Actions"
            tone="ghost"
            onPress={() => void Linking.openURL(SYNC_OUTAGES_ACTIONS_URL)}
          />
        </View>
      </AdminCard>

      {error ? <AdminAlert tone="danger" text={error} /> : null}
      {snapshot && snapshot.items.length === 0 ? <AdminAlert tone="danger" text="Snapshot rỗng." /> : null}

      <AdminCard>
        <AdminField label="Tìm kiếm" value={query} onChangeText={setQuery} placeholder="Tịnh Biên, Thới Sơn, Châu Đốc..." />
        <AdminField label="Công ty Điện lực" value={company} onChangeText={setCompany} placeholder="An Giang" />
        <View style={styles.chips}>
          {companies.slice(0, 8).map((name) => (
            <AdminChip key={name} label={name.replace('Công ty Điện lực ', '')} active={company === name} onPress={() => setCompany(company === name ? '' : name)} />
          ))}
        </View>
        <AdminField label="Điện lực" value={unit} onChangeText={setUnit} placeholder="Điện lực Tịnh Biên" />
        <View style={styles.chips}>
          {units.slice(0, 12).map((name) => (
            <AdminChip key={name} label={name.replace('Điện lực ', '')} active={unit === name} onPress={() => setUnit(unit === name ? '' : name)} />
          ))}
        </View>
        <AdminField label="Phường / xã" value={ward} onChangeText={setWard} placeholder="Phường Tịnh Biên" />
        <View style={styles.chips}>
          <AdminChip label="Tất cả" active={status === 'all'} onPress={() => setStatus('all')} />
          <AdminChip label="Sắp tới" active={status === 'upcoming'} onPress={() => setStatus('upcoming')} />
          <AdminChip label="Hôm nay cúp" active={status === 'today'} onPress={() => setStatus('today')} />
        </View>
        <AppText size={13} color={Colors.textSecondary}>
          {filtered.length} / {snapshot?.items.length ?? 0} bản ghi
        </AppText>
      </AdminCard>

      {filtered.slice(0, 80).map((item) => (
        <OutageRow key={item.id} item={item} />
      ))}
    </View>
  );
}

function OutageRow({ item }: { item: OutageSlot }) {
  const phase = getOutagePhase(item);
  const label = phase === 'upcoming' ? 'Sắp tới' : item.date === hoChiMinhIsoDate() ? 'Hôm nay cúp' : phase === 'ongoing' ? 'Đang cúp' : 'Đã qua';
  return (
    <AdminCard>
      <AppText weight="800">
        {item.date} · {item.startTime}–{item.endTime}
      </AppText>
      <AppText size={13} color={Colors.textSecondary}>
        {item.companyName || '—'} · {item.unitName || '—'}
      </AppText>
      <AppText size={13}>{item.ward}</AppText>
      <AppText size={13} color={Colors.textSecondary}>
        {item.area}
      </AppText>
      <AppText size={12} weight="700" color={phase === 'upcoming' ? Colors.upcoming : Colors.primary}>
        {label}
      </AppText>
    </AdminCard>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
