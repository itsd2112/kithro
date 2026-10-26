import { moderationPageSchema, type ReportInput, type ModerationAction } from '@aaspaas/contracts';
import { peopleRequest } from './people';
export const moderationAccess = async (signal?: AbortSignal) => {
  const value = await peopleRequest('/moderation/access', { signal });
  return Boolean(
    value && typeof value === 'object' && 'canModerate' in value && value.canModerate === true,
  );
};
export const submitReport = (input: ReportInput, csrfToken: string) =>
  peopleRequest('/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    body: JSON.stringify(input),
  });
export const fetchReports = async (
  status: string,
  cursor?: string | null,
  signal?: AbortSignal,
) => {
  const query = new URLSearchParams({ status });
  if (cursor) query.set('cursor', cursor);
  return moderationPageSchema.parse(
    await peopleRequest('/moderation/reports?' + query, { signal }),
  );
};
export const reviewReport = (
  id: string,
  action: ModerationAction,
  note: string,
  csrfToken: string,
) =>
  peopleRequest(`/moderation/reports/${id}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ action, note }),
  });
