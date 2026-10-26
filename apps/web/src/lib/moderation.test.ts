import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportInputSchema, reviewInputSchema, moderationPageSchema } from '@aaspaas/contracts';
import { submitReport, reviewReport, moderationAccess, fetchReports } from './moderation';
const id = '22222222-2222-4222-8222-222222222222';
const report = {
  requestId: id,
  type: 'group_message' as const,
  targetId: id,
  reason: 'harassment' as const,
  details: 'A concern about this message.',
};
afterEach(() => vi.unstubAllGlobals());
describe('reporting and moderation contracts', () => {
  it('accepts Unicode details while bounding and validating report targets and reasons', () => {
    expect(
      reportInputSchema.safeParse({ ...report, details: 'कृपया इस संदेश की समीक्षा करें।' })
        .success,
    ).toBe(true);
    for (const change of [
      { details: 'x'.repeat(1001) },
      { details: 'bad\u0000text' },
      { type: 'account_admin' },
      { reason: 'ban_now' },
      { targetId: 'invalid' },
    ])
      expect(reportInputSchema.safeParse({ ...report, ...change }).success).toBe(false);
    expect(
      reviewInputSchema.safeParse({ action: 'hide_message', note: 'Reviewed this evidence.' })
        .success,
    ).toBe(true);
    expect(
      reviewInputSchema.safeParse({ action: 'grant_admin', note: 'Escalate my privileges.' })
        .success,
    ).toBe(false);
    expect(reviewInputSchema.safeParse({ action: 'dismiss', note: 'no' }).success).toBe(false);
  });
  it('sends stable report request IDs and protected review actions', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json({ id, ok: true }));
    vi.stubGlobal('fetch', fetch);
    await submitReport(report, 'csrf');
    await reviewReport(id, 'hide_message', 'Reviewed this message.', 'csrf');
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      '/api/reports',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf' },
        body: JSON.stringify(report),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `/api/moderation/reports/${id}/review`,
      expect.objectContaining({
        body: JSON.stringify({ action: 'hide_message', note: 'Reviewed this message.' }),
      }),
    );
  });
  it('fails closed for unexpected capabilities and preserves denied queue access', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ canModerate: 'true' })));
    expect(await moderationAccess()).toBe(false);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ message: 'Moderator access is required.' }, { status: 403 }),
        ),
    );
    await expect(fetchReports('open')).rejects.toMatchObject({ status: 403 });
  });
  it('rejects malformed queue entries and strips administrative/private fields from parsed DTOs', () => {
    const item = {
      id,
      type: 'person',
      targetId: id,
      reason: 'spam',
      details: '',
      status: 'open',
      createdAt: '2026-10-26T00:00:00.000Z',
      evidence: { label: 'Reported profile' },
      actions: ['dismiss'],
      history: [],
      reporterId: 'private',
      email: 'private@example.invalid',
    };
    const parsed = moderationPageSchema.parse({ reports: [item], nextCursor: null });
    expect(parsed.reports[0]).not.toHaveProperty('reporterId');
    expect(parsed.reports[0]).not.toHaveProperty('email');
    expect(
      moderationPageSchema.safeParse({
        reports: [{ ...item, actions: ['grant_admin'] }],
        nextCursor: null,
      }).success,
    ).toBe(false);
  });
});
