import { useTranslation } from '../i18n';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { DeletionPreview } from '@aaspaas/contracts';
import { getDeletionPreview, deleteAccount, AccountDeletionError } from '../lib/auth';
import { useDialog } from '../hooks/use-dialog';
export function DeleteAccountDialog({
  csrfToken,
  onClose,
  onDeleted,
}: {
  csrfToken: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();

  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  const [preview, setPreview] = useState<DeletionPreview | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [confirmation, setConfirmation] = useState(''),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0),
    [uncertain, setUncertain] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setPreview(null);
    setConfirmation('');
    setError('');
    void getDeletionPreview(c.signal)
      .then((value) => {
        if (!c.signal.aborted) setPreview(value);
      })
      .catch((e) => {
        if (!c.signal.aborted)
          setError(e instanceof Error ? e.message : 'Could not load deletion details.');
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [attempt]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!preview || busy || confirmation !== 'DELETE' || uncertain) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount(confirmation, preview.token, csrfToken);
      if (mounted.current) onDeleted();
    } catch (e) {
      if (!mounted.current) return;
      if (e instanceof AccountDeletionError) {
        setError(e.message);
        if ([400, 409].includes(e.status)) setPreview(null);
        if ([401, 403].includes(e.status) || e.status >= 500) setUncertain(true);
      } else {
        setUncertain(true);
        setError(
          'We could not confirm whether deletion finished. Reload the app to check your account before trying again.',
        );
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="sign-in-dialog deletion-dialog"
      aria-labelledby="delete-account-title"
      aria-describedby="delete-account-description"
      onCancel={(e) => {
        if (busy || uncertain) e.preventDefault();
        else onClose();
      }}
    >
      <button
        className="icon-button dialog-close"
        aria-label={t('Close account deletion')}
        disabled={busy || uncertain}
        onClick={onClose}
      >
        <X size={20} />
      </button>
      <h2 id="delete-account-title" data-initial-focus tabIndex={-1}>
        {t('Delete your account?')}
      </h2>
      <p id="delete-account-description">
        {t('This is permanent. Your Google account will stay unchanged.')}
      </p>
      <ul className="deletion-effects">
        <li>
          {t(
            'Your profile, all Aaspaas sessions, connections and private conversations will be deleted.',
          )}
        </li>
        <li>
          {t('Your messages in joined groups will be deleted. Those groups will stay available.')}
        </li>
        <li>
          {t('Groups you created will be deleted, including everyone’s messages in those groups.')}
        </li>
        <li>
          {t(
            'Reported content and review notes follow a 90-day review window from the report date, then scheduled cleanup removes them.',
          )}
        </li>
      </ul>
      {loading && <p role="status">{t('Checking your account…')}</p>}
      {preview && (
        <dl className="deletion-summary">
          <div>
            <dt>{t('Groups you created')}</dt>
            <dd>{preview.ownedGroups}</dd>
          </div>
          {preview.ownedGroups > 0 && (
            <div>
              <dt>{t('Other members affected')}</dt>
              <dd>{preview.otherMembersAffected}</dd>
            </div>
          )}
          <div>
            <dt>{t('Other groups you joined')}</dt>
            <dd>{preview.joinedGroups}</dd>
          </div>
          <div>
            <dt>{t('Your group messages')}</dt>
            <dd>{preview.groupMessages}</dd>
          </div>
          <div>
            <dt>{t('Connections and requests')}</dt>
            <dd>{preview.connections}</dd>
          </div>
        </dl>
      )}
      <p className="field-hint">
        {t('There is no undo. Signing in with Google later will create a new profile.')}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {t(error)}
        </p>
      )}
      {!loading && !preview && !uncertain && (
        <button className="text-button" onClick={() => setAttempt((v) => v + 1)}>
          {t('Review details again')}
        </button>
      )}
      {uncertain ? (
        <button className="secondary-button" onClick={() => location.reload()}>
          {t('Reload app')}
        </button>
      ) : (
        <form onSubmit={submit}>
          <label htmlFor="delete-confirmation">{t('Type DELETE to confirm')}</label>
          <input
            id="delete-confirmation"
            autoComplete="off"
            spellCheck={false}
            maxLength={6}
            disabled={!preview || busy}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
          <div className="confirm-actions">
            <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>
              {t('Keep my account')}
            </button>
            <button
              type="submit"
              className="primary-button delete-account-button"
              disabled={!preview || busy || confirmation !== 'DELETE'}
            >
              {busy ? t('Deleting…') : t('Permanently delete account')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
