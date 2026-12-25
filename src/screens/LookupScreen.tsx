import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EvnspcPortalModal } from '@/components/EvnspcPortalModal';
import { EvnspcHotlineCard } from '@/components/lookup/EvnspcHotlineCard';
import { LookupPickerModal } from '@/components/lookup/LookupPickerModal';
import { LookupResultCard } from '@/components/lookup/LookupResultCard';
import { AppText } from '@/components/ui/AppText';
import { Skeleton } from '@/components/ui/Skeleton';
import { Env } from '@/config/env';
import { EVNSPC_PORTAL_URL } from '@/config/powerCompanies';
import { Colors, Layout, Radius, Spacing, Type } from '@/config/theme';
import { useTabBarInset } from '@/hooks/useTabBarInset';
import {
  evnspcUserMessage,
  fetchOutagesByUnit,
  getPowerCompanies,
  getPowerUnits,
  lookupByCustomerCode,
} from '@/services/evnspcService';
import type { OutageSlot, PowerCompany, PowerUnit } from '@/types';
import { getCurrentWeekDays } from '@/utils/date';

type LookupTab = 'unit' | 'customer';

const CUSTOMER_NOTICE =
  'Cần liên hệ Điện lực hoặc hóa đơn/xác thực chính chủ để có Mã khách hàng';
const LOOKUP_PORTAL_URL = 'https://www.cskh.evnspc.vn/TraCuu/LichNgungGiamCungCapDien';

function currentWeekRange() {
  const week = getCurrentWeekDays();
  return { from: week[0].isoDate, to: week[6].isoDate };
}

export function LookupScreen() {
  const tabInset = useTabBarInset();
  const pathname = usePathname();
  const stacked = pathname === '/lookup';

  const [tab, setTab] = useState<LookupTab>('unit');
  const [companies, setCompanies] = useState<PowerCompany[]>([]);
  const [units, setUnits] = useState<PowerUnit[]>([]);
  const [companyId, setCompanyId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [customerCode, setCustomerCode] = useState('');
  const [picker, setPicker] = useState<'company' | 'unit' | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [resultTitle, setResultTitle] = useState('');
  const [resultSubtitle, setResultSubtitle] = useState('');
  const [outages, setOutages] = useState<OutageSlot[] | null>(null);
  const [portalVisible, setPortalVisible] = useState(false);
  const [catalogNonce, setCatalogNonce] = useState(0);

  const selectedCompany = useMemo(
    () => companies.find((item) => item.id === companyId) ?? null,
    [companies, companyId],
  );
  const selectedUnit = useMemo(() => units.find((item) => item.id === unitId) ?? null, [units, unitId]);
  const proxyReady = Boolean(Env.evnspcProxyUrl || Env.outagesSnapshotUrl);
  const unitResultsLoading = tab === 'unit' && Boolean(unitId) && Boolean(selectedUnit) && outages === null && !error;

  useEffect(() => {
    let cancelled = false;
    void getPowerCompanies()
      .then((list) => {
        if (cancelled) return;
        setCompanies(list);
        setCatalogLoading(false);
        setError('');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCatalogLoading(false);
        setError(evnspcUserMessage(err) || 'Không tải được danh sách công ty điện lực');
      });
    return () => {
      cancelled = true;
    };
  }, [catalogNonce]);

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;
    void getPowerUnits(companyId)
      .then((list) => {
        if (cancelled) return;
        setUnits(list);
        setUnitsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setUnits([]);
        setUnitsLoading(false);
        setError(evnspcUserMessage(err) || 'Không tải được danh sách điện lực');
      });
    return () => {
      cancelled = true;
    };
  }, [companyId, catalogNonce]);

  useEffect(() => {
    if (tab !== 'unit' || !selectedCompany || !selectedUnit) return;
    let cancelled = false;
    void fetchOutagesByUnit(
      selectedCompany.id,
      selectedUnit.id,
      currentWeekRange(),
      { companyName: selectedCompany.name, unitName: selectedUnit.name },
      true,
    )
      .then((items) => {
        if (cancelled) return;
        setOutages(items);
        setResultTitle(selectedUnit.name);
        setResultSubtitle(`${selectedCompany.name} · ${selectedUnit.ward}`);
        setError('');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setOutages(null);
        setError(evnspcUserMessage(err) || 'Không tra cứu được lịch cúp');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCompany, selectedUnit, tab, catalogNonce]);

  const searchByCustomer = async () => {
    const code = customerCode.trim();
    if (!code) {
      setError('Nhập mã khách hàng trên hóa đơn điện.');
      return;
    }
    setSearching(true);
    setError('');
    try {
      const lookup = await lookupByCustomerCode(code);
      setResultTitle(`Mã KH ${lookup.customerCode}`);
      setResultSubtitle(lookup.message);
      setOutages(lookup.outages ?? []);
    } catch (err) {
      setOutages(null);
      setError(evnspcUserMessage(err) || 'Không tra cứu được mã khách hàng');
    } finally {
      setSearching(false);
    }
  };

  const openPortal = () => {
    if (Platform.OS === 'web') {
      window.open(LOOKUP_PORTAL_URL || EVNSPC_PORTAL_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    setPortalVisible(true);
  };

  const resetResults = () => {
    setError('');
    setOutages(null);
    setResultTitle('');
    setResultSubtitle('');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <View style={styles.titleRow}>
          {stacked ? (
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              hitSlop={8}>
              <Ionicons name="chevron-back" size={22} color={Colors.primary} />
            </Pressable>
          ) : null}
          <AppText size={20} weight="800" color={Colors.primary}>
            Tra cứu lịch cúp
          </AppText>
        </View>

        <View style={styles.segment}>
          <Pressable
            style={[styles.segmentBtn, tab === 'unit' && styles.segmentBtnActive]}
            onPress={() => {
              setTab('unit');
              resetResults();
            }}
            accessibilityRole="button"
            accessibilityLabel="Theo đơn vị quản lý">
            <AppText size={13} weight="700" color={tab === 'unit' ? Colors.white : Colors.primary}>
              Theo đơn vị quản lý
            </AppText>
          </Pressable>
          <Pressable
            style={[styles.segmentBtn, tab === 'customer' && styles.segmentBtnActive]}
            onPress={() => {
              setTab('customer');
              resetResults();
            }}
            accessibilityRole="button"
            accessibilityLabel="Theo mã khách hàng">
            <AppText size={13} weight="700" color={tab === 'customer' ? Colors.white : Colors.primary}>
              Theo mã khách hàng
            </AppText>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: stacked ? Spacing.xxl : tabInset }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {!proxyReady ? (
            <View style={styles.noticeWarn}>
              <AppText size={Type.caption} color={Colors.accent}>
                {Env.useMockOutages
                  ? 'Chưa cấu hình proxy EVNSPC. Kết quả đang dùng dữ liệu mẫu.'
                  : 'Chưa cấu hình snapshot GitHub hoặc máy chủ EVNSPC HTTPS. Không gọi trực tiếp cổng CSKH từ trình duyệt.'}
              </AppText>
            </View>
          ) : null}

          {catalogLoading ? (
            <View style={styles.formCard}>
              <Skeleton height={18} width={140} />
              <Skeleton height={44} radius={Radius.md} />
              <Skeleton height={44} radius={Radius.md} />
            </View>
          ) : tab === 'unit' ? (
            <View style={styles.formCard}>
              <AppText size={Type.caption} color={Colors.textSecondary}>
                Công ty Điện lực
              </AppText>
              <Pressable
                style={styles.select}
                onPress={() => setPicker('company')}
                accessibilityRole="button"
                accessibilityLabel="Chọn công ty điện lực">
                <AppText numberOfLines={1} style={styles.selectText}>
                  {selectedCompany?.name ?? 'Chọn công ty điện lực'}
                </AppText>
                <Ionicons name="chevron-down" size={18} color={Colors.textSecondary} />
              </Pressable>

              <AppText size={Type.caption} color={Colors.textSecondary}>
                Điện lực
              </AppText>
              <Pressable
                style={styles.select}
                onPress={() => setPicker('unit')}
                disabled={!companyId || unitsLoading}
                accessibilityRole="button"
                accessibilityLabel="Chọn điện lực">
                {unitsLoading ? (
                  <ActivityIndicator color={Colors.primary} />
                ) : (
                  <>
                    <AppText numberOfLines={1} style={styles.selectText}>
                      {selectedUnit?.name ?? 'Chọn điện lực'}
                    </AppText>
                    <Ionicons name="chevron-down" size={18} color={Colors.textSecondary} />
                  </>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.formCard}>
              <View style={styles.notice}>
                <Ionicons name="information-circle" size={18} color={Colors.primary} />
                <AppText size={Type.caption} color={Colors.textSecondary} style={styles.noticeText}>
                  {CUSTOMER_NOTICE}
                </AppText>
              </View>
              <AppText size={Type.caption} color={Colors.textSecondary}>
                Mã khách hàng
              </AppText>
              <TextInput
                value={customerCode}
                onChangeText={setCustomerCode}
                placeholder="VD: PB1201xxxxxxx"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="characters"
                style={styles.input}
              />
              <Pressable
                style={styles.primaryBtn}
                onPress={() => void searchByCustomer()}
                disabled={searching}
                accessibilityRole="button"
                accessibilityLabel="Tra cứu theo mã khách hàng">
                <AppText color={Colors.white} weight="700">
                  {searching ? 'Đang tra cứu...' : 'Tra cứu'}
                </AppText>
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={openPortal}
                accessibilityRole="button"
                accessibilityLabel="Mở cổng EVNSPC">
                <Ionicons name="open-outline" size={16} color={Colors.primary} />
                <AppText color={Colors.primary} weight="700">
                  Mở cổng EVNSPC
                </AppText>
              </Pressable>
            </View>
          )}

          {unitResultsLoading || searching ? (
            <View style={styles.formCard}>
              <Skeleton height={18} width={160} />
              <Skeleton height={64} radius={Radius.md} />
              <Skeleton height={64} radius={Radius.md} />
            </View>
          ) : null}

          {error ? (
            <View style={styles.noticeError}>
              <AppText size={Type.caption} color={Colors.danger}>
                {error}
              </AppText>
              <Pressable
                style={styles.retryBtn}
                onPress={() => {
                  setError('');
                  setCatalogLoading(true);
                  setCatalogNonce((value) => value + 1);
                  if (tab === 'customer' && customerCode.trim()) {
                    void searchByCustomer();
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="Cập nhật kết nối EVNSPC">
                <AppText size={Type.caption} weight="700" color={Colors.primary}>
                  Cập nhật
                </AppText>
              </Pressable>
            </View>
          ) : null}

          {outages && !unitResultsLoading && !searching ? (
            <LookupResultCard title={resultTitle} subtitle={resultSubtitle} outages={outages} />
          ) : null}

          <EvnspcHotlineCard />
        </ScrollView>
      </View>

      <LookupPickerModal
        visible={picker === 'company'}
        title="Công ty Điện lực"
        items={companies.map((item) => ({ id: item.id, label: item.name }))}
        selectedId={companyId}
        onSelect={(id) => {
          setCompanyId(id);
          setUnitId('');
          setUnits([]);
          setUnitsLoading(true);
          resetResults();
        }}
        onClose={() => setPicker(null)}
      />
      <LookupPickerModal
        visible={picker === 'unit'}
        title="Điện lực"
        items={units.map((item) => ({ id: item.id, label: item.name }))}
        selectedId={unitId}
        onSelect={(id) => {
          if (id === unitId) return;
          setUnitId(id);
          resetResults();
        }}
        onClose={() => setPicker(null)}
      />
      <EvnspcPortalModal visible={portalVisible} onClose={() => setPortalVisible(false)} url={LOOKUP_PORTAL_URL} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  segmentBtnActive: {
    backgroundColor: Colors.primaryDark,
  },
  content: {
    gap: Spacing.md,
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  select: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceMuted,
  },
  selectText: {
    flex: 1,
    marginRight: 8,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    color: Colors.text,
    backgroundColor: Colors.surfaceMuted,
  },
  primaryBtn: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.pill,
    alignItems: 'center',
    paddingVertical: 12,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
  },
  notice: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.md,
    padding: Spacing.sm,
  },
  noticeText: {
    flex: 1,
  },
  noticeWarn: {
    backgroundColor: Colors.accentSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  noticeError: {
    backgroundColor: Colors.dangerSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
});
