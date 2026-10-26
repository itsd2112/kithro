import { useTranslation } from '../i18n';
import { useRef } from 'react';
import { X } from 'lucide-react';
import { useDialog } from '../hooks/use-dialog';
export function ConfirmConnectionDialog({
  action,
  name,
  onCancel,
  onConfirm,
}: {
  action: 'block' | 'remove';
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();

  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  return (
    <dialog
      ref={dialog}
      className="sign-in-dialog confirm-dialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-description"
      onCancel={onCancel}
    >
      <button
        className="icon-button dialog-close"
        aria-label={t('Close confirmation')}
        onClick={onCancel}
      >
        <X size={20} />
      </button>
      <h2 id="confirm-title">
        {t(action === 'block' ? 'Block {name}?' : 'Remove {name}?', { name })}
      </h2>
      <p id="confirm-description">
        {action === 'block'
          ? t(
              'You’ll stop appearing to each other and chat access will end. Unblocking later won’t restore the connection.',
            )
          : t(
              'Your connection and chat access will end. You can send a new request after seven days.',
            )}
      </p>
      <div className="confirm-actions">
        <button className="secondary-button" data-initial-focus onClick={onCancel}>
          {t('Cancel')}
        </button>
        <button className="primary-button" onClick={onConfirm}>
          {action === 'block' ? t('Block person') : t('Remove connection')}
        </button>
      </div>
    </dialog>
  );
}
