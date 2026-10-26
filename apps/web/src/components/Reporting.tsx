import { useTranslation } from '../i18n';
import { createContext, useContext, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { reportReasons, type ReportInput } from '@aaspaas/contracts';
import { useDialog } from '../hooks/use-dialog';
import { submitReport } from '../lib/moderation';
type Target = { type: ReportInput['type']; targetId: string; label: string };
const ReportContext = createContext<((target: Target) => void) | null>(null);
export const reasonLabels: Record<ReportInput['reason'], string> = {
  spam: 'Spam or scam',
  harassment: 'Harassment or bullying',
  inappropriate: 'Inappropriate content',
  fake_profile: 'Fake profile',
  unsafe: 'Safety concern',
  other: 'Something else',
};
export function ReportProvider({
  csrfToken,
  children,
}: {
  csrfToken: string | null;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<Target | null>(null);
  return (
    <ReportContext value={csrfToken ? setTarget : null}>
      {children}
      {target && csrfToken && (
        <ReportDialog target={target} csrfToken={csrfToken} onClose={() => setTarget(null)} />
      )}
    </ReportContext>
  );
}
export function ReportButton({
  type,
  targetId,
  label,
  children = 'Report',
  className = 'text-button',
}: Target & { children?: ReactNode; className?: string }) {
  const { t } = useTranslation();
  const open = useContext(ReportContext);
  if (!open) return null;
  return (
    <button
      type="button"
      className={className}
      aria-label={t('Report {name}', { name: label })}
      onClick={() => open({ type, targetId, label })}
    >
      {typeof children === 'string' ? t(children) : children}
    </button>
  );
}
function ReportDialog({
  target,
  csrfToken,
  onClose,
}: {
  target: Target;
  csrfToken: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  const [requestId] = useState(() => crypto.randomUUID()),
    [reason, setReason] = useState<ReportInput['reason']>('spam'),
    [details, setDetails] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await submitReport(
        {
          requestId,
          type: target.type,
          targetId: target.targetId,
          reason,
          details: details.trim(),
        },
        csrfToken,
      );
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your report.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="sign-in-dialog report-dialog"
      aria-labelledby="report-title"
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else onClose();
      }}
    >
      <button
        type="button"
        className="icon-button dialog-close"
        aria-label={t('Close report')}
        disabled={busy}
        onClick={onClose}
      >
        <X size={20} />
      </button>
      <h2 id="report-title">{sent ? t('Report received') : t('Report a concern')}</h2>
      {sent ? (
        <>
          <p role="status">
            {t(
              'Thanks for letting us know. A moderator can review the reported content. Your report is not shown to the person you reported.',
            )}
          </p>
          <button className="primary-button" onClick={onClose}>
            {t('Done')}
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          <p>{target.label}</p>
          <p className="field-hint">
            {t(
              'A moderator will see your reason and the reported content. Reporting does not automatically block someone.',
            )}
          </p>
          <label htmlFor="report-reason">{t('What’s wrong?')}</label>
          <select
            id="report-reason"
            data-initial-focus
            value={reason}
            disabled={busy}
            onChange={(e) => setReason(e.target.value as ReportInput['reason'])}
          >
            {reportReasons.map((r) => (
              <option key={r} value={r}>
                {t(reasonLabels[r])}
              </option>
            ))}
          </select>
          <label htmlFor="report-details">
            {t('Anything else? ')}
            <span className="optional-label">{t('Optional')}</span>
          </label>
          <textarea
            id="report-details"
            rows={4}
            maxLength={1000}
            disabled={busy}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={t('Explain what happened. Avoid sharing phone numbers or passwords.')}
          />
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
          <div className="confirm-actions">
            <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>
              {t('Cancel')}
            </button>
            <button className="primary-button" disabled={busy}>
              {busy ? t('Sending…') : t('Send report')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
