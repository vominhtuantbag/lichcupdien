import { Text, type TextProps, type TextStyle } from 'react-native';

import { Colors, Type } from '@/config/theme';

type TextVariant = 'display' | 'title' | 'body' | 'caption' | 'micro';

interface AppTextProps extends TextProps {
  weight?: TextStyle['fontWeight'];
  color?: string;
  size?: number;
  variant?: TextVariant;
  tabular?: boolean;
}

const VARIANT_SIZE: Record<TextVariant, number> = {
  display: Type.display,
  title: Type.title,
  body: Type.body,
  caption: Type.caption,
  micro: Type.micro,
};

export function AppText({
  weight = '400',
  color = Colors.text,
  size,
  variant,
  tabular = false,
  style,
  ...rest
}: AppTextProps) {
  const fontSize = size ?? (variant ? VARIANT_SIZE[variant] : Type.body);
  return (
    <Text
      {...rest}
      style={[
        {
          color,
          fontSize,
          fontWeight: weight,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
        },
        style,
      ]}
    />
  );
}
