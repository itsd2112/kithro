import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSession, saveProfile, logout } from './auth';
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
});
