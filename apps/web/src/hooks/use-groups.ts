import { useCallback, useEffect, useRef, useState } from 'react';
import type { GroupList } from '@aaspaas/contracts';
import { fetchGroups, type GroupFilters } from '../lib/groups';
export function useGroups(filters: GroupFilters, viewerId?: string) {
  const [result, setResult] = useState<GroupList>({ groups: [], nextCursor: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [moreLoading, setMoreLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const moreAbort = useRef<AbortController | null>(null);
  const { locality, district, interest, q, mine } = filters;
  useEffect(() => {
    const controller = new AbortController();
    moreAbort.current?.abort();
    setResult({ groups: [], nextCursor: null });
    setLoading(true);
    setMoreLoading(false);
    setError('');
    const timer = setTimeout(() => {
      fetchGroups({ locality, district, interest, q, mine }, null, controller.signal)
        .then((value) => {
          if (!controller.signal.aborted) setResult(value);
        })
        .catch((failure) => {
          if (!controller.signal.aborted)
            setError(failure instanceof Error ? failure.message : 'Could not load groups.');
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
      moreAbort.current?.abort();
    };
  }, [locality, district, interest, q, mine, viewerId, attempt]);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  async function loadMore() {
    if (!result.nextCursor || moreLoading) return;
    const controller = new AbortController();
    moreAbort.current?.abort();
    moreAbort.current = controller;
    setMoreLoading(true);
    setError('');
    try {
      const page = await fetchGroups(filters, result.nextCursor, controller.signal);
      if (!controller.signal.aborted)
        setResult((previous) => ({
          groups: [
            ...previous.groups,
            ...page.groups.filter((group) => !previous.groups.some((old) => old.id === group.id)),
          ],
          nextCursor: page.nextCursor,
        }));
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(failure instanceof Error ? failure.message : 'Could not load more groups.');
    } finally {
      if (!controller.signal.aborted) setMoreLoading(false);
    }
  }
  return { ...result, loading, error, moreLoading, reload, loadMore };
}
