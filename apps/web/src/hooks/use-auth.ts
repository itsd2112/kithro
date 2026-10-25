import { useCallback, useEffect, useState } from 'react';
import type { SessionResponse } from '@aaspaas/contracts';
import { getSession, logout } from '../lib/auth';

export function useAuth() {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getSession(controller.signal)
      .then(setSession)
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load your account. Please try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSession(await getSession());
    } catch {
      setError('Could not load your account. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);
  const signOut = async () => {
    if (!session?.csrfToken) return;
    await logout(session.csrfToken);
    setSession({ googleConfigured: session.googleConfigured, user: null, csrfToken: null });
  };
  return { session, setSession, loading, error, reload, signOut };
}
