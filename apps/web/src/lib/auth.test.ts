import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getSession,
  saveProfile,
  logout,
  getDeletionPreview,
  deleteAccount,
  AccountDeletionError,
} from './auth';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const anonymous = { googleConfigured: true, user: null, csrfToken: null };
describe('account API client', () => {
  it('loads a validated session with cookies and no browser caching', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(anonymous));
    vi.stubGlobal('fetch', fetch);
    expect(await getSession()).toEqual(anonymous);
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/session',
      expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
    );
  });
  it('rejects malformed account data and reports expired sessions', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ user: { role: 'admin' } })));
    await expect(getSession()).rejects.toThrow('Could not load');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    await expect(getSession()).rejects.toThrow('expired');
  });
  it('sends the CSRF token and only supplied profile fields in a credentialed write', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(anonymous));
    vi.stubGlobal('fetch', fetch);
    const profile = {
      displayName: 'Neha',
      locality: 'Dhampur',
      district: 'Bijnor',
      interests: ['Study' as const],
    };
    await saveProfile(profile, 'csrf');
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/profile',
      expect.objectContaining({
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf' },
        body: JSON.stringify(profile),
      }),
    );
  });
  it('does not pretend a rejected logout succeeded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
    await expect(logout('csrf')).rejects.toThrow('Could not sign out');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(logout('csrf')).resolves.toBeUndefined();
  });
  it('loads only the owner deletion preview without exposing account or group identifiers', async () => {
    const preview = {
      ownedGroups: 1,
      joinedGroups: 2,
      groupMessages: 3,
      connections: 4,
      otherMembersAffected: 5,
      expiresAt: '2026-10-26T01:00:00.000Z',
      token: 'signed-preview',
    };
    const fetch = vi
      .fn()
      .mockResolvedValue(Response.json({ ...preview, email: 'private', groupIds: ['private'] }));
    vi.stubGlobal('fetch', fetch);
    expect(await getDeletionPreview()).toEqual(preview);
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/account/deletion',
      expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
    );
  });
  it('sends confirmation and signed preview with CSRF, without a caller-selected target account', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    await expect(deleteAccount('DELETE', 'signed-preview', 'csrf')).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/account',
      expect.objectContaining({
        method: 'DELETE',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf' },
        body: JSON.stringify({ confirmation: 'DELETE', token: 'signed-preview' }),
      }),
    );
  });
  it('preserves a changed-group rejection so deletion details can be reviewed again', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { message: 'Your created groups changed. Review deletion details again.' },
            { status: 409 },
          ),
        ),
    );
    await expect(deleteAccount('DELETE', 'old-preview', 'csrf')).rejects.toBeInstanceOf(
      AccountDeletionError,
    );
    await expect(deleteAccount('DELETE', 'old-preview', 'csrf')).rejects.toMatchObject({
      status: 409,
    });
  });
  it('does not claim deletion after a network failure or accept an invalid preview', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(deleteAccount('DELETE', 'signed-preview', 'csrf')).rejects.toThrow(
      'Failed to fetch',
    );
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(new Response('<html>Unexpected proxy page</html>', { status: 200 })),
    );
    await expect(deleteAccount('DELETE', 'signed-preview', 'csrf')).rejects.toThrow(
      'not confirmed',
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ownedGroups: -1 })));
    await expect(getDeletionPreview()).rejects.toThrow();
  });
});
