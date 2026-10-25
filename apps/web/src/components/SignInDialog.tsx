import { useEffect, useRef } from 'react';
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
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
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
      <h2 id="sign-in-title">
        Your people.
        <br />
        One step closer.
      </h2>
      <p>Sign in to make a profile and find people who share your interests.</p>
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
        No new password to remember. Your profile details come next.
      </p>
    </dialog>
  );
}
