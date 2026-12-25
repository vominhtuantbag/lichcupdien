import { useCallback, useEffect, useState } from 'react';

import { restoreUserSession, type UserSession } from '@/services/authService';

export function useAuthSession() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const restored = await restoreUserSession();
    setSession(restored);
    setReady(true);
    return restored;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const restored = await restoreUserSession();
      if (cancelled) return;
      setSession(restored);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { session, setSession, ready, refresh };
}
