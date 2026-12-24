import { useEffect } from 'react';

import { useAppStore } from '@/store/appStore';

/** Khởi tạo dữ liệu trang chủ một lần khi mở app. */
export function useBootstrap() {
  const bootstrap = useAppStore((state) => state.bootstrap);
  const hydrated = useAppStore((state) => state.hydrated);

  useEffect(() => {
    if (!hydrated) {
      void bootstrap();
    }
  }, [bootstrap, hydrated]);
}
