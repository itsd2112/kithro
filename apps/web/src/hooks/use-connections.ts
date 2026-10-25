import { useCallback, useEffect, useRef } from 'react';
import type { ConnectionPage, ConnectionSection, Interest } from '@aaspaas/contracts';
import { getConnections } from '../lib/people';
import { useCachedPages } from './use-cached-pages';
export type ConnectionFilters = {
  section: ConnectionSection;
  q: string;
  interest: Interest | 'All';
};
const empty: ConnectionPage = {
  section: 'chats',
  items: [],
  nextCursor: null,
  counts: { chats: 0, connected: 0, incoming: 0, outgoing: 0 },
};
const merge = (current: ConnectionPage, next: ConnectionPage): ConnectionPage => ({
  ...next,
  items: [
    ...current.items,
    ...next.items.filter(
      (row) => !current.items.some((old) => old.connectionId === row.connectionId),
    ),
  ],
});
export function useConnections(
  filters: ConnectionFilters,
  refreshKey: number,
  busy: boolean,
  active = true,
) {
  const { section, q, interest } = filters;
  const totals = useRef(empty.counts);
  const fetchPage = useCallback(
    (cursor: string | null, signal: AbortSignal) =>
      getConnections(
        new URLSearchParams({
          section,
          ...(q.trim() ? { q: q.trim() } : {}),
          ...(interest !== 'All' ? { interest } : {}),
          ...(cursor ? { cursor } : {}),
        }),
        signal,
      ).then((page) => {
        if (!signal.aborted) totals.current = page.counts;
        return page;
      }),
    [section, q, interest],
  );
  const pages = useCachedPages({
    key: JSON.stringify({ section, q: q.trim(), interest }),
    initial: empty,
    fetchPage,
    merge,
    enabled: active,
    revision: refreshKey,
    delay: q ? 250 : 0,
  });
  const { loading, moreLoading, expanded, reload } = pages;
  useEffect(() => {
    if (!active || expanded || loading || moreLoading || busy) return;
    const timer = window.setInterval(() => {
      if (
        !document.hidden &&
        !document.activeElement?.matches('.connections-search input') &&
        !document.querySelector('details[open], [aria-haspopup="menu"][aria-expanded="true"]')
      )
        reload();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [active, expanded, loading, moreLoading, busy, reload]);
  return { ...pages, ...pages.data, counts: totals.current };
}
