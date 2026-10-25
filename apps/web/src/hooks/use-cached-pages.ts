import { useCallback, useEffect, useRef, useState } from 'react';
// Component-local cache: changing tabs never briefly renders another tab's rows.
// Keeping this out of a module-global store also clears private results on logout.
export function useCachedPages<T extends { nextCursor: string | null }>({
  key,
  initial,
  fetchPage,
  merge,
  enabled = true,
  revision = 0,
  delay = 0,
}: {
  key: string;
  initial: T;
  fetchPage: (cursor: string | null, signal: AbortSignal) => Promise<T>;
  merge: (current: T, next: T) => T;
  enabled?: boolean;
  revision?: number;
  delay?: number;
}) {
  type Entry = { data: T; revision: number; expanded: boolean };
  const cache = useRef(new Map<string, Entry>());
  const [result, setResult] = useState<{ key: string | null; entry: Entry }>({
    key: null,
    entry: { data: initial, revision, expanded: false },
  });
  const [status, setStatus] = useState({ key, revision, loading: true, more: false, error: '' }),
    [attempt, setAttempt] = useState(0);
  const moreAbort = useRef<AbortController | null>(null),
    version = useRef(0),
    lastRun = useRef<{ revision: number; attempt: number } | null>(null);
  const stored = cache.current.get(key),
    cached = stored?.revision === revision ? stored : undefined;
  const entry = result.key === key && result.entry.revision === revision ? result.entry : cached;
  const data = entry?.data ?? initial,
    hasLoaded = Boolean(entry);
  const remember = useCallback((key: string, entry: Entry) => {
    cache.current.delete(key);
    cache.current.set(key, entry);
    if (cache.current.size > 12) cache.current.delete(cache.current.keys().next().value!);
  }, []);
  useEffect(() => {
    const controller = new AbortController(),
      current = ++version.current;
    moreAbort.current?.abort();
    const force = Boolean(
      lastRun.current &&
      (lastRun.current.revision !== revision || lastRun.current.attempt !== attempt),
    );
    lastRun.current = { revision, attempt };
    if (!enabled) return () => controller.abort();
    const saved = cache.current.get(key),
      valid = saved?.revision === revision ? saved : undefined;
    if (valid) setResult({ key, entry: valid });
    // Previously expanded lists stay expanded on return. Refresh deliberately starts over.
    if (valid?.expanded && !force) {
      setStatus({ key, revision, loading: false, more: false, error: '' });
      return () => controller.abort();
    }
    setStatus({ key, revision, loading: true, more: false, error: '' });
    const timer = window.setTimeout(() => {
      fetchPage(null, controller.signal)
        .then((data) => {
          if (controller.signal.aborted || current !== version.current) return;
          const next = { data, revision, expanded: false };
          remember(key, next);
          setResult({ key, entry: next });
        })
        .catch((e) => {
          if (!controller.signal.aborted)
            setStatus({
              key,
              revision,
              loading: false,
              more: false,
              error: e instanceof Error ? e.message : 'Could not load this list. Please retry.',
            });
        })
        .finally(() => {
          if (!controller.signal.aborted)
            setStatus((previous) =>
              previous.key === key && previous.revision === revision
                ? { ...previous, loading: false }
                : previous,
            );
        });
    }, delay);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      moreAbort.current?.abort();
    };
  }, [key, enabled, revision, attempt, delay, fetchPage, remember]);
  const loading = status.key === key && status.revision === revision ? status.loading : !hasLoaded,
    moreLoading = status.key === key && status.revision === revision && status.more;
  async function loadMore() {
    if (!enabled || !data.nextCursor || loading || moreLoading) return;
    const controller = new AbortController(),
      current = version.current;
    moreAbort.current?.abort();
    moreAbort.current = controller;
    setStatus({ key, revision, loading: false, more: true, error: '' });
    try {
      const next = await fetchPage(data.nextCursor, controller.signal);
      if (!controller.signal.aborted && current === version.current) {
        const merged = { data: merge(data, next), revision, expanded: true };
        remember(key, merged);
        setResult({ key, entry: merged });
      }
    } catch (e) {
      if (!controller.signal.aborted)
        setStatus({
          key,
          revision,
          loading: false,
          more: false,
          error: e instanceof Error ? e.message : 'Could not load more. Please retry.',
        });
    } finally {
      if (!controller.signal.aborted)
        setStatus((previous) =>
          previous.key === key && previous.revision === revision
            ? { ...previous, more: false }
            : previous,
        );
    }
  }
  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const invalidate = useCallback(() => {
    cache.current.clear();
    setAttempt((value) => value + 1);
  }, []);
  return {
    data,
    hasLoaded,
    loading,
    moreLoading,
    error: status.key === key && status.revision === revision ? status.error : '',
    expanded: entry?.expanded ?? false,
    loadMore,
    reload,
    invalidate,
  };
}
