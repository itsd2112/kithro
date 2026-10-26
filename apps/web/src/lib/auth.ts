import {
  deletionPreviewSchema,
  sessionResponseSchema,
  type SessionResponse,
  type ProfileInput,
} from '@aaspaas/contracts';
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

export class AccountDeletionError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
async function deletionRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(apiUrl(path), {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(15_000)])
      : AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    let message = 'Could not load account deletion details. Please try again.';
    try {
      const body = await response.json();
      if (typeof body.message === 'string' && body.message.length < 220) message = body.message;
    } catch {
      /* Keep a generic gateway error. */
    }
    throw new AccountDeletionError(message, response.status);
  }
  return response;
}
export async function getDeletionPreview(signal?: AbortSignal) {
  return deletionPreviewSchema.parse(
    await (await deletionRequest('/auth/account/deletion', { signal })).json(),
  );
}
export async function deleteAccount(confirmation: string, token: string, csrfToken: string) {
  const response = await deletionRequest('/auth/account', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ confirmation, token }),
  });
  if (response.status !== 204) throw new Error('Account deletion was not confirmed.');
}
