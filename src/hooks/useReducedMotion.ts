import { useReducedMotion as useReanimatedReducedMotion } from 'react-native-reanimated';

/** Tôn trọng Reduce Motion / prefers-reduced-motion trên Web. */
export function useReducedMotion(): boolean {
  return useReanimatedReducedMotion();
}
