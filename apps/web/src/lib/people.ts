import {
  peopleListSchema,
  connectionPageSchema,
  blockedPeopleSchema,
  threadSchema,
  directMessageSchema,
} from '@aaspaas/contracts';
import { apiUrl } from './api';
export class PeopleError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function peopleRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(apiUrl(path), {
    credentials: 'include',
    cache: 'no-store',
    ...options,
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(10_000)])
      : AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    let message = 'Could not connect. Please try again.';
    try {
      const body = await response.json();
      if (typeof body.message === 'string') message = body.message;
    } catch {
      /* A gateway may return no JSON. */
    }
    throw new PeopleError(
      response.status === 401 ? 'Your session expired. Please sign in again.' : message,
      response.status,
    );
  }
  return response.json() as Promise<unknown>;
}
export const getPeople = async (query: URLSearchParams, signal?: AbortSignal) =>
  peopleListSchema.parse(await peopleRequest('/people?' + query, { signal }));
export const getConnections = async (query: URLSearchParams, signal?: AbortSignal) =>
  connectionPageSchema.parse(await peopleRequest('/connections?' + query, { signal }));
export const getBlocked = async (signal?: AbortSignal) =>
  blockedPeopleSchema.parse(await peopleRequest('/connections/blocked', { signal }));
export const connectionAction = (path: string, method: string, csrfToken: string) =>
  peopleRequest(path, { method, headers: { 'X-CSRF-Token': csrfToken } });
export const getThread = async (id: string, query: URLSearchParams, signal?: AbortSignal) =>
  threadSchema.parse(await peopleRequest(`/connections/${id}/messages?${query}`, { signal }));
export const sendMessage = async (
  id: string,
  body: string,
  generation: number,
  clientMessageId: string,
  csrfToken: string,
) =>
  directMessageSchema.parse(
    await peopleRequest(`/connections/${id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ body, generation, clientMessageId }),
    }),
  );
