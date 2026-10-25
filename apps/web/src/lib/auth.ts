import { sessionResponseSchema, type SessionResponse, type ProfileInput } from '@aaspaas/contracts';
import { apiUrl } from './api';

async function authRequest(path: string, options: RequestInit = {}): Promise<SessionResponse> {
  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch(apiUrl(path), {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('Your session has expired. Please sign in again.');
    if (response.status === 403) throw new Error('Please reload the page before trying again.');
    if (response.status === 400)
      throw new Error('Check your name, town/village, district and interests.');
    throw new Error('Could not connect right now. Please try again.');
  }
  const result = sessionResponseSchema.safeParse(await response.json());
  if (!result.success) throw new Error('Could not load your account. Please try again.');
  return result.data;
}
export const getSession = (signal?: AbortSignal): Promise<SessionResponse> =>
  authRequest('/auth/session', signal ? { signal } : {});
export const saveProfile = (profile: ProfileInput, csrfToken: string): Promise<SessionResponse> =>
  authRequest('/auth/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    body: JSON.stringify(profile),
  });
export async function logout(csrfToken: string): Promise<void> {
  const response = await fetch(apiUrl('/auth/logout'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrfToken },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok && response.status !== 401)
    throw new Error('Could not sign out. Please try again.');
}
