/** Design tokens 2027 — Soft Bento UI + Crisp Editorial Hierarchy. */
export const Colors = {
  primary: '#31b4ac',
  /** Nền nút/badge chữ trắng — đậm hơn `#31b4ac` để đủ tương phản. */
  primaryDark: '#1C7F7A',
  primarySoft: '#E6F7F6',
  accent: '#C9973B',
  accentSoft: '#F8F1DE',
  danger: '#D9483B',
  dangerSoft: '#FDECEA',
  success: '#16A34A',
  successSoft: '#E8F6EE',
  upcoming: '#D97706',
  upcomingSoft: '#FEF3C7',
  background: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  text: '#102033',
  textSecondary: '#5B6B7C',
  textMuted: '#8A97A6',
  border: '#E6ECF5',
  tabInactive: '#8A93A0',
  overlay: 'rgba(15, 32, 51, 0.42)',
  pill: '#EEF3F8',
  weatherDot: '#E8B931',
  white: '#FFFFFF',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const Type = {
  display: 22,
  title: 17,
  body: 14,
  caption: 12,
  micro: 11,
} as const;

export const Layout = {
  screenPadding: 16,
  cardGap: 12,
  maxContentWidth: 560,
  tabBarHeight: 68,
  bannerHeight: 176,
  iconButton: 40,
} as const;

export const Shadow = {
  card: {
    shadowColor: '#0F2744',
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  floating: {
    shadowColor: '#0F2744',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;

export const Motion = {
  fast: 180,
  base: 240,
  carouselMs: 4800,
} as const;
