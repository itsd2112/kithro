import { useTranslation } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import type { ModerationReport, ModerationAction } from '@aaspaas/contracts';
import { fetchReports, reviewReport } from '../lib/moderation';
import { useDialog } from '../hooks/use-dialog';
import { reasonLabels } from './Reporting';
const labels: Record<ModerationAction, string> = {
  dismiss: 'Dismiss report',
  hide_message: 'Hide message',
  restore_message: 'Restore message',
  close_group: 'Close group',
  reopen_group: 'Reopen group',
  suspend_account: 'Suspend account',
  restore_account: 'Restore account',
};
const explanations: Record<ModerationAction, string> = {
  dismiss: 'Close this report without changing the reported content.',
  hide_message: 'Replace this message with a moderation notice for chat participants.',
  restore_message: 'Make the original message visible to participants again.',
  close_group: 'Remove this group from discovery and stop joining and group chat.',
  reopen_group: 'Make this group and its chat available again.',
  suspend_account:
    'Revoke this account’s sessions and prevent signing in, discovery and private chat.',
  restore_account: 'Allow this account to sign in again. Previous sessions remain revoked.',
};
export function ModerationPanel({ csrfToken }: { csrfToken: string }) {
  const { t, locale } = useTranslation();

  const [status, setStatus] = useState('open'),
    [rows, setRows] = useState<ModerationReport[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0),
    [review, setReview] = useState<ModerationReport | null>(null);
  const generation = useRef(0);
  useEffect(() => {
    const c = new AbortController();
    generation.current++;
    setLoading(true);
    setError('');
    setRows([]);
    setCursor(null);
    void fetchReports(status, null, c.signal)
      .then((data) => {
        if (!c.signal.aborted) {
          setRows(data.reports);
          setCursor(data.nextCursor);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Could not load reports.');
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [status, attempt]);
  async function more() {
    const g = generation.current;
    setBusy(true);
    try {
      const data = await fetchReports(status, cursor);
      if (g === generation.current) {
        setRows((p) => [...new Map([...p, ...data.reports].map((r) => [r.id, r])).values()]);
        setCursor(data.nextCursor);
      }
    } catch (e) {
      if (g === generation.current)
        setError(e instanceof Error ? e.message : 'Could not load reports.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="moderation-panel" aria-labelledby="moderation-title">
      <div className="section-heading">
        <h2 id="moderation-title">{t('Moderation reports')}</h2>
        <button className="text-button" onClick={() => setAttempt((v) => v + 1)}>
          {t('Refresh reports')}
        </button>
      </div>
      <p className="field-hint">
        {t(
          'Reported content only. Review the evidence before taking action. Every action is recorded.',
        )}
      </p>
      <div className="moderation-filter">
        <label htmlFor="moderation-status">{t('Report status')}</label>
        <select
          id="moderation-status"
          value={status}
          disabled={busy}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="open">{t('Needs review')}</option>
          <option value="resolved">{t('Action taken')}</option>
          <option value="dismissed">{t('Dismissed')}</option>
        </select>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {t(error)}
        </p>
      )}
      {loading ? (
        <p role="status">{t('Loading reports…')}</p>
      ) : !rows.length && !error ? (
        <p className="empty-state">{t('No reports in this section.')}</p>
      ) : (
        rows.map((r) => (
          <article className="moderation-report" key={r.id}>
            <div>
              <span className="eyebrow">
                {t(
                  {
                    person: 'Person',
                    group: 'Group',
                    direct_message: 'Direct message',
                    group_message: 'Group message',
                  }[r.type],
                )}
              </span>
              <h3>{r.evidence.label}</h3>
              <p>
                {t(reasonLabels[r.reason])} · {new Date(r.createdAt).toLocaleString(locale)}
              </p>
            </div>
            {r.evidence.body && <blockquote>{r.evidence.body}</blockquote>}
            {r.details && (
              <p>
                <strong>{t('Reporter’s note: ')}</strong>
                {r.details}
              </p>
            )}
            {r.history.length > 0 && (
              <details>
                <summary>
                  {t('Review history (')}
                  {r.history.length})
                </summary>
                {r.history.map((h, i) => (
                  <p key={i}>
                    {t(labels[h.action as ModerationAction] ?? h.action)} · {h.note} ·{' '}
                    {new Date(h.createdAt).toLocaleString(locale)}
                  </p>
                ))}
              </details>
            )}
            {r.actions.length > 0 && (
              <button className="secondary-button" onClick={() => setReview(r)}>
                {t('Review report')}
              </button>
            )}
          </article>
        ))
      )}
      {cursor && (
        <button className="secondary-button" disabled={busy} onClick={() => void more()}>
          {busy ? t('Loading…') : t('Load more reports')}
        </button>
      )}
      {review && (
        <ReviewDialog
          report={review}
          csrfToken={csrfToken}
          onClose={() => setReview(null)}
          onSaved={() => {
            setReview(null);
            setAttempt((v) => v + 1);
          }}
        />
      )}
    </section>
  );
}
function ReviewDialog({
  report,
  csrfToken,
  onClose,
  onSaved,
}: {
  report: ModerationReport;
  csrfToken: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();

  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  const [action, setAction] = useState<ModerationAction>(report.actions[0]!),
    [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <dialog
      ref={dialog}
      className="sign-in-dialog report-dialog"
      aria-labelledby="review-title"
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else onClose();
      }}
    >
      <h2 id="review-title">{t('Review report')}</h2>
      <p>{report.evidence.label}</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          try {
            await reviewReport(report.id, action, note.trim(), csrfToken);
            onSaved();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not save review.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="review-action">{t('Action')}</label>
        <select
          id="review-action"
          data-initial-focus
          disabled={busy}
          value={action}
          onChange={(e) => setAction(e.target.value as ModerationAction)}
        >
          {report.actions.map((a) => (
            <option key={a} value={a}>
              {t(labels[a])}
            </option>
          ))}
        </select>
        <p className="field-hint">{t(explanations[action])}</p>
        <label htmlFor="review-note">{t('Review note')}</label>
        <textarea
          id="review-note"
          rows={3}
          minLength={5}
          maxLength={1000}
          required
          disabled={busy}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <p className="field-hint">{t('This note stays in the moderator review history.')}</p>
        {error && (
          <p className="form-error" role="alert">
            {t(error)}
          </p>
        )}
        <div className="confirm-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>
            {t('Cancel')}
          </button>
          <button className="primary-button" disabled={busy || note.trim().length < 5}>
            {busy ? t('Saving…') : t('Confirm action')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
