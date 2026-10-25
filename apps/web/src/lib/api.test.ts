import { afterEach, describe, expect, it, vi } from 'vitest';
import { getApiHealth } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('API health client', () => {
  it('accepts a compatible response and includes credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        status: 'ok',
        service: 'aaspaas-api',
        version: '0.1.0',
        timestamp: new Date().toISOString(),
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    expect((await getApiHealth()).status).toBe('ok');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('does not report success for a server error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('unavailable', { status: 503 })));
    await expect(getApiHealth()).rejects.toThrow('503');
  });

  it('rejects a successful HTTP response with the wrong application contract', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'ok' })));
    await expect(getApiHealth()).rejects.toThrow('incompatible');
  });

  it('surfaces a network failure instead of treating it as connected', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network unavailable')));
    await expect(getApiHealth()).rejects.toThrow('network unavailable');
  });

  it('respects a configured API base URL', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com/api/');
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        status: 'ok',
        service: 'aaspaas-api',
        version: '0.1.0',
        timestamp: new Date().toISOString(),
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await getApiHealth();
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.com/api/health', expect.anything());
  });
});
