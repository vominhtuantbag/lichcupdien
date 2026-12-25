import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/config/theme';

export function AdminCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function AdminButton({
  label,
  onPress,
  tone = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[
        styles.btn,
        tone === 'ghost' && styles.btnGhost,
        tone === 'danger' && styles.btnDanger,
        disabled && styles.btnDisabled,
      ]}
    >
      <AppText
        weight="700"
        color={tone === 'ghost' ? Colors.primary : Colors.white}
        size={13}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

export function AdminField({
  label,
  ...input
}: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <AppText size={12} weight="700" color={Colors.textSecondary}>
        {label}
      </AppText>
      <TextInput
        placeholderTextColor={Colors.textMuted}
        {...input}
        style={[styles.input, input.multiline && styles.inputMultiline, input.style]}
      />
    </View>
  );
}

export function AdminChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.chip, active && styles.chipActive]}
    >
      <AppText size={12} weight="700" color={active ? Colors.white : Colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function AdminAlert({
  tone,
  text,
}: {
  tone: 'warn' | 'ok' | 'danger';
  text: string;
}) {
  const background =
    tone === 'ok' ? Colors.successSoft : tone === 'danger' ? Colors.dangerSoft : Colors.upcomingSoft;
  const color = tone === 'ok' ? Colors.success : tone === 'danger' ? Colors.danger : Colors.upcoming;
  return (
    <View style={[styles.alert, { backgroundColor: background }]}>
      <AppText size={13} weight="700" color={color}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  btn: {
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGhost: {
    backgroundColor: Colors.primarySoft,
  },
  btnDanger: {
    backgroundColor: Colors.danger,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  field: {
    gap: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Colors.text,
    backgroundColor: Colors.white,
    fontSize: 14,
  },
  inputMultiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  chip: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: Colors.primaryDark,
  },
  alert: {
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
