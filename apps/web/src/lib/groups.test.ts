import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchGroups,
  fetchRecommendedGroups,
  createGroup,
  changeMembership,
  getGroupThread,
  sendGroupMessage,
  GroupChatError,
} from './groups';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const group = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Study Circle',
  description: 'Practise questions together.',
  interest: 'Study',
  locality: 'Dhampur',
  district: 'Bijnor',
  members: 1,
  membership: 'owner',
  createdAt: '2026-10-25T00:00:00.000Z',
};
describe('groups API client', () => {
  it('encodes filters and uses a credentialed no-store request', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ groups: [group], nextCursor: null }));
    vi.stubGlobal('fetch', fetch);
    expect((await fetchGroups({ locality: 'Dhampur', q: '% practice' })).groups).toHaveLength(1);
    expect(fetch).toHaveBeenCalledWith(
      '/api/groups?locality=Dhampur&q=%25+practice',
      expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
    );
  });
  it('loads private recommendations with session credentials and validates the response', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ groups: [group], nextCursor: null }));
    vi.stubGlobal('fetch', fetch);
    expect((await fetchRecommendedGroups()).groups[0]?.id).toBe(group.id);
    expect(fetch).toHaveBeenCalledWith(
      '/api/groups/recommended',
      expect.objectContaining({
        credentials: 'include',
        cache: 'no-store',
      }),
    );
  });
  it('includes CSRF and a stable request id when creating a group', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json(group));
    vi.stubGlobal('fetch', fetch);
    const input = {
      requestId: '33333333-3333-4333-8333-333333333333',
      name: 'Study Circle',
      description: 'Practise questions together.',
      interest: 'Study' as const,
      locality: 'Dhampur',
      district: 'Bijnor',
    };
    await createGroup(input, 'csrf');
    expect(fetch).toHaveBeenCalledWith(
      '/api/groups',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf' },
        body: JSON.stringify(input),
      }),
    );
  });
  it('sends join and leave as protected writes', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json(group));
    vi.stubGlobal('fetch', fetch);
    await changeMembership(group.id, true, 'csrf');
    await changeMembership(group.id, false, 'csrf');
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `/api/groups/${group.id}/membership`,
      expect.objectContaining({
        method: 'PUT',
        credentials: 'include',
        headers: { 'X-CSRF-Token': 'csrf' },
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `/api/groups/${group.id}/membership`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
  it('reports rejected membership changes and rejects incompatible list data', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ message: 'Please sign in again.' }, { status: 401 })),
    );
    await expect(changeMembership(group.id, true, 'csrf')).rejects.toThrow('Please sign in again.');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ groups: [{ name: 'incomplete' }] })),
    );
    await expect(fetchGroups({})).rejects.toThrow();
  });
  it('preserves member access failures so an open chat can be cleared', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ message: 'Join this group to read and send messages.' }, { status: 403 }),
        ),
    );
    await expect(
      getGroupThread(group.id, new URLSearchParams({ after: '0' })),
    ).rejects.toBeInstanceOf(GroupChatError);
    await expect(getGroupThread(group.id, new URLSearchParams())).rejects.toMatchObject({
      status: 403,
    });
  });
  it('uses the group message protocol and parses sender information without direct-chat generations', async () => {
    const message = {
      id: group.id,
      sequence: 1,
      senderId: group.id,
      senderName: 'Study partner',
      mine: true,
      body: 'नमस्ते',
      createdAt: group.createdAt,
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ messages: [message], hasEarlier: false, latestSequence: 1 }),
      )
      .mockResolvedValueOnce(Response.json(message));
    vi.stubGlobal('fetch', fetch);
    expect(
      (await getGroupThread(group.id, new URLSearchParams({ after: '0' }))).messages[0]?.senderName,
    ).toBe('Study partner');
    expect(await sendGroupMessage(group.id, message.body, group.id, 'csrf')).toEqual(message);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `/api/groups/${group.id}/messages?after=0`,
      expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `/api/groups/${group.id}/messages`,
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf' },
        body: JSON.stringify({ body: message.body, clientMessageId: group.id }),
      }),
    );
  });
});
