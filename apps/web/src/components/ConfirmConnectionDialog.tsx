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
        aria-label="Close confirmation"
        onClick={onCancel}
      >
        <X size={20} />
      </button>
      <h2 id="confirm-title">
        {action === 'block' ? 'Block' : 'Remove'} {name}?
      </h2>
      <p id="confirm-description">
        {action === 'block'
          ? 'You’ll stop appearing to each other and chat access will end. Unblocking later won’t restore the connection.'
          : 'Your connection and chat access will end. You can send a new request after seven days.'}
      </p>
      <div className="confirm-actions">
        <button className="secondary-button" data-initial-focus onClick={onCancel}>
          Cancel
        </button>
        <button className="primary-button" onClick={onConfirm}>
          {action === 'block' ? 'Block person' : 'Remove connection'}
        </button>
      </div>
    </dialog>
  );
}
