import { BackButton } from '@/components/ui/BackButton';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminButton } from '@/components/admin/AdminUi';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';
import { AdminBannersPanel } from '@/screens/admin/AdminBannersPanel';
import { AdminLoginForm } from '@/screens/admin/AdminLoginForm';
import { AdminNotificationsPanel } from '@/screens/admin/AdminNotificationsPanel';
import { AdminOutagesPanel } from '@/screens/admin/AdminOutagesPanel';
import { AdminOverviewPanel } from '@/screens/admin/AdminOverviewPanel';
import { AdminUsersPanel } from '@/screens/admin/AdminUsersPanel';
import {
  isAllowedAdminEmail,
  restoreUserSession,
  signOutUser,
  type UserSession,
} from '@/services/authService';
import { router } from 'expo-router';

const MENUS = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'outages', label: 'Lịch cúp điện' },
  { id: 'notifications', label: 'Thông báo & Lịch gửi' },
  { id: 'banners', label: 'Banner' },
  { id: 'users', label: 'Người dùng & Gói VIP' },
] as const;

type MenuId = (typeof MENUS)[number]['id'];

function AdminBackButton() {
  return <BackButton label="Cá nhân" icon="arrow-back" size={18} showLabel />;
}

export function AdminScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<UserSession | null>(null);
  const [menu, setMenu] = useState<MenuId>('overview');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const restored = await restoreUserSession();
      if (cancelled) return;
      setSession(restored);
      setBooting(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const allowed = Boolean(session && isAllowedAdminEmail(session.email));

  const logout = async () => {
    await signOutUser();
    setSession(null);
    setMenu('overview');
  };

  const panel = useMemo(() => {
    if (!session || !allowed) return null;
    if (menu === 'outages') return <AdminOutagesPanel />;
    if (menu === 'notifications') return <AdminNotificationsPanel />;
    if (menu === 'banners') return <AdminBannersPanel />;
    if (menu === 'users') return <AdminUsersPanel session={session} />;
    return <AdminOverviewPanel session={session} />;
  }, [allowed, menu, session]);

  if (booting) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.boot}>
          <AppText color={Colors.textSecondary}>Đang kiểm tra phiên đăng nhập…</AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (session && !allowed) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.denied}>
          <AdminBackButton />
          <AppText size={22} weight="800" color={Colors.primary}>
            Không có quyền truy cập
          </AppText>
          <AppText size={14} color={Colors.textSecondary}>
            Tài khoản {session.email} không được vào trang quản trị.
          </AppText>
          <AdminButton label="Quay về Trang chủ" onPress={() => router.replace('/')} />
          <AdminButton label="Đăng xuất" tone="ghost" onPress={() => void logout()} />
        </View>
      </SafeAreaView>
    );
  }

  if (!allowed) {
    return (
      <SafeAreaView style={styles.safe}>
        <AdminBackButton />
        <AdminLoginForm onSignedIn={setSession} onSignedOut={() => setSession(null)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.shell, desktop && styles.shellDesktop]}>
        <View style={[styles.nav, desktop ? styles.navDesktop : styles.navMobile]}>
          <AdminBackButton />
          <AppText size={18} weight="800" color={Colors.primary}>
            Admin
          </AppText>
          <AppText size={12} color={Colors.textMuted}>
            {session?.email}
          </AppText>
          <View style={[styles.menuList, !desktop && styles.menuListMobile]}>
            {MENUS.map((item) => {
              const active = item.id === menu;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setMenu(item.id)}
                  accessibilityRole="button"
                  style={[styles.menuItem, active && styles.menuItemActive]}>
                  <AppText size={13} weight="700" color={active ? Colors.white : Colors.primary}>
                    {item.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AdminButton label="Đăng xuất" tone="ghost" onPress={() => void logout()} />
        </View>
        <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
          {panel}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  denied: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  shell: { flex: 1 },
  shellDesktop: { flexDirection: 'row' },
  nav: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  navDesktop: {
    width: 260,
    borderRightWidth: 1,
  },
  navMobile: {
    borderBottomWidth: 1,
  },
  menuList: { gap: 8 },
  menuListMobile: { flexDirection: 'row', flexWrap: 'wrap' },
  menuItem: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  menuItemActive: {
    backgroundColor: Colors.primaryDark,
  },
  content: { flex: 1 },
  contentInner: {
    padding: Spacing.lg,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
  },
});
