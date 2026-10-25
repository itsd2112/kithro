import { useEffect, type RefObject } from 'react';
// Native dialogs contain keyboard focus; restore it to the trigger when closed.
export function useDialog(dialog: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = dialog.current;
    element?.showModal();
    const initial = element?.querySelector<HTMLElement>('[data-initial-focus]:not(:disabled)');
    initial?.focus();
    function wrapFocus(event: KeyboardEvent) {
      if (event.key !== 'Tab' || !element) return;
      const controls = [
        ...element.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((control) => control.getClientRects().length > 0);
      const first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    element?.addEventListener('keydown', wrapFocus);
    return () => {
      element?.removeEventListener('keydown', wrapFocus);
      element?.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [dialog]);
}
