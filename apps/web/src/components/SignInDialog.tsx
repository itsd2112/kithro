import { useDialog } from '../hooks/use-dialog';
import { useRef } from 'react';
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
      <button className="icon-button dialog-close" aria-label="Close sign in" onClick={onClose}>
        <X size={20} />
      </button>
      <span className="eyebrow">Welcome to Aaspaas</span>
      <h2 id="sign-in-title">Join Aaspaas</h2>
      <p>New here or coming back? Use your Google account to continue.</p>
      {loading ? (
        <p role="status">Checking sign-in…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button className="secondary-button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <button
            className="google-button"
            data-initial-focus
            disabled={!configured}
            onClick={() => window.location.assign(apiUrl('/auth/google'))}
          >
            Continue with Google <ArrowRight size={17} aria-hidden="true" />
          </button>
          {!configured && (
            <p className="feature-note" role="status">
              Sign-in is being set up. Please check back soon.
            </p>
          )}
        </>
      )}
      <p className="sign-in-footnote">
        No new password needed. First time? We’ll help you set up your profile.
      </p>
    </dialog>
  );
}
