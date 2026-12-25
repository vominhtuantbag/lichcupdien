import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';
import {
  isAllowedAdminEmail,
  isAuthConfigured,
  signInUser,
  signOutUser,
  signUpUser,
  type UserSession,
} from '@/services/authService';

export function AccountCard({
  session,
  onSessionChange,
}: {
  session: UserSession | null;
  onSessionChange: (session: UserSession | null) => void;
}) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const isAdmin = Boolean(session && isAllowedAdminEmail(session.email));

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
        onSessionChange(result.session);
        setPassword('');
        return;
      }
      const next = await signInUser(email, password);
      onSessionChange(next);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xử lý được tài khoản.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    await signOutUser();
    onSessionChange(null);
    setPassword('');
    setBusy(false);
  };

  if (session) {
    return (
      <View style={styles.card}>
        <AppText size={12} color={Colors.textSecondary}>
          Tài khoản
        </AppText>
        <AppText weight="700">{session.email}</AppText>
        <AppText size={12} color={Colors.textSecondary}>
          {isAdmin ? 'Quyền quản trị' : 'Tài khoản người dùng'}
        </AppText>
        {isAdmin ? (
          <Pressable onPress={() => router.push('/admin')} accessibilityRole="button">
            <AppText color={Colors.primary} weight="700">
              Quản trị
            </AppText>
          </Pressable>
        ) : null}
        <Pressable onPress={() => void logout()} disabled={busy} accessibilityRole="button">
          <AppText color={Colors.primary} weight="600">
            Đăng xuất
          </AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <AppText weight="800" color={Colors.primary}>
        Tài khoản
      </AppText>
      <AppText size={12} color={Colors.textSecondary}>
        Đăng nhập hoặc đăng ký bằng email để quản lý gói VIP sau này.
      </AppText>
      {!isAuthConfigured() ? (
        <AppText size={12} color={Colors.danger}>
          Chưa cấu hình Supabase URL / anon key.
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
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="Email"
        placeholderTextColor={Colors.textMuted}
        style={styles.input}
        accessibilityLabel="Email"
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'signup' ? 'new-password' : 'password'}
        placeholder="Mật khẩu"
        placeholderTextColor={Colors.textMuted}
        style={styles.input}
        accessibilityLabel="Mật khẩu"
      />
      {error ? (
        <AppText size={12} color={Colors.danger}>
          {error}
        </AppText>
      ) : null}
      {info ? (
        <AppText size={12} color={Colors.success}>
          {info}
        </AppText>
      ) : null}
      <Pressable
        onPress={() => void submit()}
        disabled={busy}
        accessibilityRole="button"
        style={[styles.btn, busy && styles.btnDisabled]}
      >
        <AppText color={Colors.white} weight="700">
          {busy ? 'Đang xử lý…' : mode === 'signup' ? 'Đăng ký' : 'Đăng nhập'}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 8,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: Colors.text,
    backgroundColor: Colors.surfaceMuted,
  },
  btn: {
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.55,
  },
});
