import { healthResponseSchema, type HealthResponse } from '@aaspaas/contracts';

export async function getApiHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  const timeout = AbortSignal.timeout(5_000);
  const response = await fetch(`${base}/health`, {
    credentials: 'include',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });

  if (!response.ok) throw new Error(`API health check failed (${response.status}).`);
  const parsed = healthResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error('API returned an incompatible health response.');
  return parsed.data;
}

export function apiUrl(path: string): string {
  return `${(import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')}${path}`;
}
