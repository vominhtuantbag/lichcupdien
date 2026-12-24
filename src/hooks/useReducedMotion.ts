import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useReducedMotion as useReanimatedReducedMotion } from 'react-native-reanimated';

/** Tôn trọng Reduce Motion / prefers-reduced-motion trên Web. */
export function useReducedMotion(): boolean {
  const reanimated = useReanimatedReducedMotion();
  const [webReduced, setWebReduced] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setWebReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  return Boolean(reanimated || webReduced);
}
