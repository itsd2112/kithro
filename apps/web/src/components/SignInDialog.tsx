import { InformationLinks } from './InformationLinks';
import { useTranslation } from '../i18n';
import { useDialog } from '../hooks/use-dialog';
import { useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { apiUrl } from '../lib/api';

type Props = {
  configured: boolean;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onClose: () => void;
};
export function SignInDialog({ configured, loading, error, onRetry, onClose }: Props) {
  const { t } = useTranslation();

  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  return (
    <dialog
      ref={dialog}
      className="sign-in-dialog"
      aria-labelledby="sign-in-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) {
          const bounds = dialog.current.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            onClose();
        }
      }}
    >
      <button
        className="icon-button dialog-close"
        aria-label={t('Close sign in')}
        onClick={onClose}
      >
        <X size={20} />
      </button>
      <span className="eyebrow">{t('Welcome to Aaspaas')}</span>
      <h2 id="sign-in-title">{t('Join Aaspaas')}</h2>
      <p>{t('New here or coming back? Use your Google account to continue.')}</p>
      {loading ? (
        <p role="status">{t('Checking sign-in…')}</p>
      ) : error ? (
        <div role="alert">
          <p>{t(error)}</p>
          <button className="secondary-button" onClick={onRetry}>
            {t('Try again')}
          </button>
        </div>
      ) : (
        <>
          <label className="adult-confirmation">
            <input
              type="checkbox"
              data-initial-focus
              checked={adultConfirmed}
              onChange={(event) => setAdultConfirmed(event.target.checked)}
            />
            <span>{t('I am 18 or older. Aaspaas is currently an 18+ pilot.')}</span>
          </label>
          <button
            className="google-button"
            disabled={!configured || !adultConfirmed}
            onClick={() => window.location.assign(apiUrl('/auth/google'))}
          >
            {t('Continue with Google ')}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
          {!configured && (
            <p className="feature-note" role="status">
              {t('Sign-in is being set up. Please check back soon.')}
            </p>
          )}
        </>
      )}
      <InformationLinks />
      <p className="sign-in-footnote">
        {t('No new password needed. First time? We’ll help you set up your profile.')}
      </p>
    </dialog>
  );
}
