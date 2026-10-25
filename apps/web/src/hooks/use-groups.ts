import { useCallback } from 'react';
import type { GroupList } from '@aaspaas/contracts';
import { fetchGroups, type GroupFilters } from '../lib/groups';
import { useCachedPages } from './use-cached-pages';
const empty: GroupList = { groups: [], nextCursor: null };
const merge = (current: GroupList, next: GroupList): GroupList => ({
  ...next,
  groups: [
    ...current.groups,
    ...next.groups.filter((row) => !current.groups.some((old) => old.id === row.id)),
  ],
});
export function useGroups(filters: GroupFilters, viewerId?: string, active = true) {
  const { locality, district, interest, q, mine } = filters;
  const fetchPage = useCallback(
    (cursor: string | null, signal: AbortSignal) =>
      fetchGroups({ locality, district, interest, q, mine }, cursor, signal),
    [locality, district, interest, q, mine],
  );
  const pages = useCachedPages({
    key: JSON.stringify({ locality, district, interest, q: q?.trim(), mine, viewerId }),
    initial: empty,
    fetchPage,
    merge,
    enabled: active,
    delay: q ? 200 : 0,
  });
  return { ...pages, ...pages.data, reload: pages.invalidate };
}
