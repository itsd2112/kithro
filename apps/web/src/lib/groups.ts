import {
  groupListSchema,
  groupMessageSchema,
  groupThreadSchema,
  groupSchema,
  type CreateGroupInput,
  type CommunityGroup,
  type GroupList,
  type Interest,
} from '@aaspaas/contracts';
import { apiUrl } from './api';
export type GroupFilters = {
  locality?: string;
  district?: string;
  interest?: Interest;
  q?: string;
  mine?: boolean;
};
export class GroupChatError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
async function send(path: string, options: RequestInit = {}) {
  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch(apiUrl(path), {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
  });
  if (!response.ok) {
    let message = 'Could not load groups. Please try again.';
    try {
      const body = await response.json();
      if (typeof body.message === 'string' && body.message.length < 220) message = body.message;
    } catch {
      /* Keep the generic error for non-JSON responses. */
    }
    throw new GroupChatError(message, response.status);
  }
  return response.json() as Promise<unknown>;
}
export async function fetchGroups(
  filters: GroupFilters,
  cursor?: string | null,
  signal?: AbortSignal,
): Promise<GroupList> {
  const query = new URLSearchParams();
  for (const key of ['locality', 'district', 'interest', 'q'] as const)
    if (filters[key]) query.set(key, filters[key]);
  if (cursor) query.set('cursor', cursor);
  return groupListSchema.parse(
    await send(`/groups${filters.mine ? '/mine' : ''}?${query}`, signal ? { signal } : {}),
  );
}
export async function fetchRecommendedGroups(signal?: AbortSignal): Promise<GroupList> {
  return groupListSchema.parse(await send('/groups/recommended', signal ? { signal } : {}));
}
export async function createGroup(
  input: CreateGroupInput,
  csrfToken: string,
): Promise<CommunityGroup> {
  return groupSchema.parse(
    await send('/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify(input),
    }),
  );
}
export async function changeMembership(
  id: string,
  join: boolean,
  csrfToken: string,
): Promise<CommunityGroup> {
  return groupSchema.parse(
    await send(`/groups/${encodeURIComponent(id)}/membership`, {
      method: join ? 'PUT' : 'DELETE',
      headers: { 'X-CSRF-Token': csrfToken },
    }),
  );
}

export async function getGroupThread(id: string, query: URLSearchParams, signal?: AbortSignal) {
  return groupThreadSchema.parse(
    await send(`/groups/${encodeURIComponent(id)}/messages?${query}`, { signal }),
  );
}
export async function sendGroupMessage(
  id: string,
  body: string,
  clientMessageId: string,
  csrfToken: string,
) {
  return groupMessageSchema.parse(
    await send(`/groups/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ body, clientMessageId }),
    }),
  );
}
