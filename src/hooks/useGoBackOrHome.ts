import { router, usePathname } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';

/** Màn phụ: trên Web nếu lịch sử rỗng thì fallback về Trang chủ (hoặc Cá nhân cho /admin). */
export function useGoBackOrHome() {
  const pathname = usePathname();
  return useCallback(() => {
    const adminRoute = pathname === '/admin' || pathname.startsWith('/admin-notifications');
    const fallback = adminRoute ? '/profile' : '/';
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      // Khi mở trực tiếp URL màn phụ, expo-router có thể vẫn có entry history ảo.
      if (window.history.length <= 1 || !document.referrer) {
        window.location.replace(fallback);
        return;
      }
    }
    if (!router.canGoBack()) {
      router.replace(adminRoute ? '/profile' : '/');
      return;
    }
    router.back();
  }, [pathname]);
}
