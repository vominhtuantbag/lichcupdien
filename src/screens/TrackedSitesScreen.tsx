import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EvnspcPortalModal } from '@/components/EvnspcPortalModal';
import { AppText } from '@/components/ui/AppText';
import {
  FREE_FAVORITE_LIMIT_MESSAGE,
  MAX_FAVORITE_LOCATIONS,
  canAddFavoriteLocation,
} from '@/config/favorites';
import { EVNSPC_PORTAL_URL } from '@/config/powerCompanies';
import { Colors, Layout, Radius, Spacing } from '@/config/theme';
import {
  evnspcUserMessage,
  getPowerCompanies,
  getPowerUnits,
  lookupByCustomerCode,
} from '@/services/evnspcService';
import { useAppStore } from '@/store/appStore';
import type { Facility, FacilityIcon, PowerCompany, PowerUnit } from '@/types';
import { unitKeysMatch } from '@/utils/normalize';

type AddTab = 'unit' | 'customer';

const CUSTOMER_NOTICE =
  'Tra cứu/đồng bộ theo Mã khách hàng có thể cần liên hệ Điện lực hoặc xác thực chính chủ trên cổng CSKH EVNSPC.';

function iconForName(name: string): FacilityIcon {
  const q = name.trim().toLowerCase();
  if (q.includes('ba mẹ') || q.includes('bame')) return 'people';
  if (q.includes('công ty') || q.includes('cong ty')) return 'business';
  return 'home';
}

export function TrackedSitesScreen() {
  const facilities = useAppStore((s) => s.facilities);
  const saveFacilities = useAppStore((s) => s.saveFacilities);
  const canAdd = canAddFavoriteLocation(facilities.length);
  const overLimit = facilities.length > MAX_FAVORITE_LOCATIONS;

  const [addVisible, setAddVisible] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Facility | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [portalVisible, setPortalVisible] = useState(false);

  const setDefault = async (id: string) => {
    await saveFacilities(facilities.map((item) => ({ ...item, isDefault: item.id === id })));
  };

  const remove = async (id: string) => {
    const next = facilities.filter((item) => item.id !== id);
    if (next.length && !next.some((item) => item.isDefault)) {
      next[0] = { ...next[0], isDefault: true };
    }
    await saveFacilities(next);
  };

  const openPortal = () => {
    if (Platform.OS === 'web') {
      window.open(EVNSPC_PORTAL_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    setPortalVisible(true);
  };

  const saveRename = async () => {
    const trimmed = renameValue.trim();
    if (!renameTarget || !trimmed) return;
    await saveFacilities(
      facilities.map((item) => (item.id === renameTarget.id ? { ...item, name: trimmed } : item)),
    );
    setRenameTarget(null);
    setRenameValue('');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.phone}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Quay lại">
            <Ionicons name="chevron-back" size={24} color={Colors.primary} />
          </Pressable>
          <AppText size={18} weight="800" color={Colors.primary}>
            Địa điểm yêu thích
          </AppText>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {overLimit ? (
            <View style={styles.limitNotice}>
              <AppText size={12} color={Colors.accent}>
                Đang lưu {facilities.length} địa điểm. Trang chủ chỉ hiện {MAX_FAVORITE_LOCATIONS} mục đầu. Hãy xóa bớt để còn tối đa {MAX_FAVORITE_LOCATIONS} địa điểm.
              </AppText>
            </View>
          ) : null}
          {facilities.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardMeta}>
                <AppText weight="700">
                  {item.name} {item.isDefault ? '• Mặc định lịch tuần' : ''}
                </AppText>
                <AppText size={12} color={Colors.textSecondary}>
                  {item.unitName ?? (item.customerCode ? `Mã KH ${item.customerCode}` : item.ward)}
                  {item.companyName ? ` — ${item.companyName}` : item.city ? ` — ${item.city}` : ''}
                </AppText>
                {item.customerCode && item.unitName ? (
                  <AppText size={12} color={Colors.textMuted}>
                    Mã KH: {item.customerCode}
                  </AppText>
                ) : null}
              </View>
              <Pressable
                onPress={() => void setDefault(item.id)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Đặt ${item.name} làm mặc định`}>
                <Ionicons
                  name={item.isDefault ? 'star' : 'star-outline'}
                  size={20}
                  color={Colors.accent}
                />
              </Pressable>
              <Pressable
                onPress={() => {
                  setRenameTarget(item);
                  setRenameValue(item.name);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Sửa tên ${item.name}`}>
                <Ionicons name="create-outline" size={20} color={Colors.primary} />
              </Pressable>
              <Pressable
                onPress={() => void remove(item.id)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Xóa ${item.name}`}>
                <Ionicons name="trash-outline" size={20} color={Colors.danger} />
              </Pressable>
            </View>
          ))}

          <Pressable
            style={[styles.addBtn, !canAdd && styles.addBtnDisabled]}
            onPress={() => {
              if (!canAdd) return;
              setAddVisible(true);
            }}
            disabled={!canAdd}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canAdd }}
            accessibilityLabel="Thêm địa điểm">
            <Ionicons name="add" size={20} color="#fff" />
            <AppText color="#fff" weight="700">
              + Thêm địa điểm
            </AppText>
          </Pressable>
          {!canAdd ? (
            <AppText size={12} color={Colors.textSecondary} style={styles.limitHint}>
              {FREE_FAVORITE_LIMIT_MESSAGE}
            </AppText>
          ) : null}
        </ScrollView>
      </View>

      {addVisible ? (
        <AddSiteSheet
          visible={addVisible}
          existingCount={facilities.length}
          onClose={() => setAddVisible(false)}
          onOpenPortal={openPortal}
          onSave={async (facility) => {
            if (!canAddFavoriteLocation(facilities.length)) return;
            await saveFacilities([...facilities, facility]);
            setAddVisible(false);
          }}
        />
      ) : null}

      <Modal visible={!!renameTarget} transparent animationType="fade" onRequestClose={() => setRenameTarget(null)}>
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <AppText weight="800" color={Colors.primary}>
              Sửa tên địa điểm
            </AppText>
            <TextInput
              value={renameValue}
              onChangeText={setRenameValue}
              placeholder="Nhà, Nhà ba mẹ, Công ty..."
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setRenameTarget(null)}>
                <AppText color={Colors.textSecondary} weight="600">
                  Hủy
                </AppText>
              </Pressable>
              <Pressable onPress={() => void saveRename()}>
                <AppText color={Colors.primary} weight="700">
                  Lưu
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <EvnspcPortalModal visible={portalVisible} onClose={() => setPortalVisible(false)} />
    </SafeAreaView>
  );
}

function AddSiteSheet({
  visible,
  existingCount,
  onClose,
  onSave,
  onOpenPortal,
}: {
  visible: boolean;
  existingCount: number;
  onClose: () => void;
  onSave: (facility: Facility) => Promise<void>;
  onOpenPortal: () => void;
}) {
  const [tab, setTab] = useState<AddTab>('unit');
  const [label, setLabel] = useState('');
  const [companies, setCompanies] = useState<PowerCompany[]>([]);
  const [units, setUnits] = useState<PowerUnit[]>([]);
  const [companyId, setCompanyId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [customerCode, setCustomerCode] = useState('');
  const [lookupMessage, setLookupMessage] = useState('');
  const [unitsReadyFor, setUnitsReadyFor] = useState('');
  const [saving, setSaving] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [catalogNonce, setCatalogNonce] = useState(0);
  const [picker, setPicker] = useState<'company' | 'unit' | null>(null);
  const loadingUnits = Boolean(companyId) && unitsReadyFor !== companyId;

  useEffect(() => {
    let cancelled = false;
    void getPowerCompanies()
      .then((list) => {
        if (cancelled) return;
        setCatalogError('');
        setCompanies(list);
        const first =
          list.find((item) => item.id === 'pc-an-giang' || item.code === 'PB12') ??
          list.find((item) => unitKeysMatch(item.name, 'An Giang')) ??
          list[0];
        setCompanyId(first?.id ?? '');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setCatalogError(evnspcUserMessage(error) || 'Không tải được danh mục EVNSPC');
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
        setCatalogError('');
        setUnits(list);
        setUnitId((current) => (list.some((item) => item.id === current) ? current : list[0]?.id ?? ''));
        setUnitsReadyFor(companyId);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setUnits([]);
        setUnitsReadyFor(companyId);
        setCatalogError(evnspcUserMessage(error) || 'Không tải được danh sách điện lực');
      });
    return () => {
      cancelled = true;
    };
  }, [companyId, catalogNonce]);

  const selectedCompany = useMemo(
    () => companies.find((item) => item.id === companyId) ?? null,
    [companies, companyId],
  );
  const selectedUnit = useMemo(() => units.find((item) => item.id === unitId) ?? null, [units, unitId]);

  const submitUnit = async () => {
    const name = label.trim();
    if (!name || !selectedCompany || !selectedUnit) return;
    setSaving(true);
    try {
      await onSave({
        id: `facility-${Date.now()}`,
        name,
        ward: selectedUnit.ward,
        district: selectedUnit.district,
        city: selectedUnit.city ?? selectedCompany.city,
        icon: iconForName(name),
        isDefault: existingCount === 0,
        coords: selectedUnit.coords,
        companyId: selectedCompany.id,
        companyName: selectedCompany.name,
        unitId: selectedUnit.id,
        unitName: selectedUnit.name,
        lookupMode: 'unit',
      });
    } finally {
      setSaving(false);
    }
  };

  const submitCustomer = async () => {
    const name = label.trim();
    const code = customerCode.trim();
    if (!name || !code) return;
    setSaving(true);
    try {
      const lookup = await lookupByCustomerCode(code);
      setLookupMessage(lookup.message);
      const companyUnits = lookup.companyId ? await getPowerUnits(lookup.companyId) : units;
      const unit = lookup.unitId ? companyUnits.find((item) => item.id === lookup.unitId) : undefined;
      await onSave({
        id: `facility-${Date.now()}`,
        name,
        ward: lookup.ward ?? unit?.ward ?? code,
        district: unit?.district,
        city: unit?.city,
        icon: iconForName(name),
        isDefault: existingCount === 0,
        coords: unit?.coords,
        companyId: lookup.companyId ?? unit?.companyId,
        unitId: lookup.unitId ?? unit?.id,
        unitName: unit?.name,
        customerCode: lookup.customerCode,
        lookupMode: 'customer',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <Pressable style={styles.sheetDismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHead}>
            <AppText size={17} weight="800" color={Colors.primary}>
              Thêm địa điểm
            </AppText>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.tabs}>
            <Pressable
              style={[styles.tab, tab === 'unit' && styles.tabActive]}
              onPress={() => setTab('unit')}
              accessibilityRole="button"
              accessibilityLabel="Theo Đơn vị quản lý">
              <AppText size={13} weight="700" color={tab === 'unit' ? '#fff' : Colors.primary}>
                Theo Đơn vị quản lý
              </AppText>
            </Pressable>
            <Pressable
              style={[styles.tab, tab === 'customer' && styles.tabActive]}
              onPress={() => setTab('customer')}
              accessibilityRole="button"
              accessibilityLabel="Theo Mã khách hàng">
              <AppText size={13} weight="700" color={tab === 'customer' ? '#fff' : Colors.primary}>
                Theo Mã khách hàng
              </AppText>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            {catalogError ? (
              <View style={styles.catalogError}>
                <AppText size={12} color={Colors.danger}>
                  {catalogError}
                </AppText>
                <Pressable
                  onPress={() => {
                    setCatalogError('');
                    setUnitsReadyFor('');
                    setCatalogNonce((value) => value + 1);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Cập nhật kết nối EVNSPC">
                  <AppText size={12} weight="700" color={Colors.primary}>
                    Cập nhật
                  </AppText>
                </Pressable>
              </View>
            ) : null}
            {tab === 'unit' ? (
              <>
                <AppText size={12} color={Colors.textSecondary}>
                  Công ty Điện lực
                </AppText>
                <Pressable
                  style={styles.select}
                  onPress={() => setPicker('company')}
                  accessibilityRole="button"
                  accessibilityLabel="Chọn công ty điện lực">
                  <AppText style={styles.selectText} numberOfLines={1}>
                    {selectedCompany?.name ?? 'Chọn công ty điện lực'}
                  </AppText>
                  <Ionicons name="chevron-down" size={18} color={Colors.textSecondary} />
                </Pressable>

                <AppText size={12} color={Colors.textSecondary}>
                  Điện lực
                </AppText>
                <Pressable
                  style={styles.select}
                  onPress={() => setPicker('unit')}
                  disabled={!companyId || loadingUnits}
                  accessibilityRole="button"
                  accessibilityLabel="Chọn điện lực">
                  {loadingUnits ? (
                    <ActivityIndicator color={Colors.primary} />
                  ) : (
                    <>
                      <AppText style={styles.selectText} numberOfLines={1}>
                        {selectedUnit?.name ?? 'Chọn điện lực'}
                      </AppText>
                      <Ionicons name="chevron-down" size={18} color={Colors.textSecondary} />
                    </>
                  )}
                </Pressable>
              </>
            ) : (
              <>
                <AppText size={12} color={Colors.textSecondary}>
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
                <View style={styles.notice}>
                  <Ionicons name="information-circle" size={18} color={Colors.primary} />
                  <AppText size={12} color={Colors.textSecondary} style={styles.noticeText}>
                    {CUSTOMER_NOTICE}
                  </AppText>
                </View>
                {lookupMessage ? (
                  <AppText size={12} color={Colors.primary}>
                    {lookupMessage}
                  </AppText>
                ) : null}
                <Pressable
                  style={styles.portalBtn}
                  onPress={onOpenPortal}
                  accessibilityRole="button"
                  accessibilityLabel="Mở trang tra cứu EVNSPC">
                  <Ionicons name="open-outline" size={18} color={Colors.primary} />
                  <AppText color={Colors.primary} weight="700">
                    Mở trang tra cứu EVNSPC
                  </AppText>
                </Pressable>
              </>
            )}

            <AppText size={12} color={Colors.textSecondary}>
              Nhãn hiển thị
            </AppText>
            <TextInput
              value={label}
              onChangeText={setLabel}
              placeholder="Nhà, Nhà ba mẹ, Công ty"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
            />

            <Pressable
              style={[styles.submit, saving && styles.submitDisabled]}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Lưu cơ sở"
              onPress={() => void (tab === 'unit' ? submitUnit() : submitCustomer())}>
              <AppText color="#fff" weight="700">
                {saving ? 'Đang lưu...' : 'Lưu địa điểm'}
              </AppText>
            </Pressable>
          </ScrollView>
        </View>

        {picker ? (
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerCard}>
              <AppText weight="800" color={Colors.primary}>
                {picker === 'company' ? 'Công ty Điện lực' : 'Điện lực'}
              </AppText>
              <ScrollView style={styles.pickerList}>
                {(picker === 'company'
                  ? companies.map((item) => ({ id: item.id, label: item.name }))
                  : units.map((item) => ({ id: item.id, label: item.name }))
                ).map((item) => {
                  const selectedId = picker === 'company' ? companyId : unitId;
                  const active = item.id === selectedId;
                  return (
                    <Pressable
                      key={item.id}
                      style={[styles.pickerRow, active && styles.pickerRowActive]}
                      onPress={() => {
                        if (picker === 'company') setCompanyId(item.id);
                        else setUnitId(item.id);
                        setPicker(null);
                      }}>
                      <AppText weight={active ? '700' : '500'} color={active ? Colors.primary : Colors.text}>
                        {item.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Pressable onPress={() => setPicker(null)}>
                <AppText color={Colors.textSecondary} style={{ textAlign: 'center' }}>
                  Đóng
                </AppText>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  phone: { flex: 1, width: '100%', maxWidth: Layout.maxContentWidth, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
  },
  content: { padding: Spacing.lg, gap: 10, paddingBottom: 40 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardMeta: { flex: 1, minWidth: 0, gap: 2 },
  addBtn: {
    marginTop: 8,
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 6,
  },
  addBtnDisabled: {
    opacity: 0.45,
  },
  limitNotice: {
    backgroundColor: Colors.accentSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  limitHint: {
    textAlign: 'center',
  },
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  dialog: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: 12,
  },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16 },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 10,
    color: Colors.text,
    backgroundColor: Colors.surface,
  },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: Colors.overlay },
  sheetDismiss: { flex: 1 },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '88%',
    paddingBottom: Spacing.lg,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    marginTop: 8,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.pill,
    borderRadius: Radius.pill,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  tabActive: { backgroundColor: Colors.primaryDark },
  sheetBody: { padding: Spacing.lg, gap: 8, paddingBottom: 28 },
  select: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceMuted,
  },
  selectText: { flex: 1 },
  notice: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  noticeText: { flex: 1 },
  catalogError: {
    backgroundColor: Colors.dangerSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 8,
  },
  portalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
  },
  submit: {
    marginTop: 8,
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.md,
    alignItems: 'center',
    paddingVertical: 12,
  },
  submitDisabled: { opacity: 0.6 },
  pickerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  pickerCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: 10,
    maxHeight: '70%',
  },
  pickerList: { maxHeight: 360 },
  pickerRow: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: Radius.sm,
  },
  pickerRowActive: { backgroundColor: Colors.primarySoft },
});
