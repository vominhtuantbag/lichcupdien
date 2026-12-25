import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AdminButton, AdminCard, AdminField } from '@/components/admin/AdminUi';
import { AppText } from '@/components/ui/AppText';
import { Colors, Spacing } from '@/config/theme';
import {
  isAuthConfigured,
  signInUser,
  signOutUser,
  signUpUser,
  type UserSession,
} from '@/services/authService';

export function AdminLoginForm({
  onSignedIn,
  onSignedOut,
}: {
  onSignedIn: (session: UserSession) => void;
  onSignedOut: () => void;
}) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'signup') {
        const result = await signUpUser(email, password);
        if (result.needsEmailConfirm) {
          setInfo('Đã gửi email xác nhận. Mở hộp thư rồi đăng nhập.');
          setMode('signin');
          return;
        }
        if (result.session) onSignedIn(result.session);
        return;
      }
      const next = await signInUser(email, password);
      onSignedIn(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xử lý được tài khoản.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    await signOutUser();
    setPassword('');
    onSignedOut();
    setBusy(false);
  };

  return (
    <View style={styles.wrap}>
      <AdminCard>
        <AppText size={22} weight="800" color={Colors.primary}>
          Quản trị nội bộ
        </AppText>
        <AppText size={13} color={Colors.textSecondary}>
          Đăng nhập hoặc đăng ký bằng email. Chỉ tài khoản admin mới vào được bảng điều khiển.
        </AppText>
        {!isAuthConfigured() ? (
          <AppText size={13} color={Colors.danger}>
            Cần cấu hình EXPO_PUBLIC_SUPABASE_URL và EXPO_PUBLIC_SUPABASE_ANON_KEY.
          </AppText>
        ) : null}
        <View style={styles.modeRow}>
          <Pressable onPress={() => setMode('signin')} accessibilityRole="button">
            <AppText weight="700" color={mode === 'signin' ? Colors.primary : Colors.textMuted}>
              Đăng nhập
            </AppText>
          </Pressable>
          <Pressable onPress={() => setMode('signup')} accessibilityRole="button">
            <AppText weight="700" color={mode === 'signup' ? Colors.primary : Colors.textMuted}>
              Đăng ký
            </AppText>
          </Pressable>
        </View>
        <AdminField
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="email@example.com"
        />
        <AdminField
          label="Mật khẩu"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'signup' ? 'new-password' : 'password'}
          placeholder="Mật khẩu"
        />
        {error ? (
          <AppText size={13} color={Colors.danger}>
            {error}
          </AppText>
        ) : null}
        {info ? (
          <AppText size={13} color={Colors.success}>
            {info}
          </AppText>
        ) : null}
        <AdminButton
          label={busy ? 'Đang xử lý…' : mode === 'signup' ? 'Đăng ký' : 'Đăng nhập'}
          onPress={() => void submit()}
          disabled={busy}
        />
        <AdminButton label="Đăng xuất" tone="ghost" onPress={() => void logout()} disabled={busy} />
      </AdminCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 16,
  },
});
