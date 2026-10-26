import { useTranslation } from '../i18n';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react';
import type { AccountProfile } from '@aaspaas/contracts';
export function AccountMenu({
  user,
  active,
  onProfile,
  onSettings,
  onLogOut,
}: {
  user: AccountProfile;
  active: 'profile' | 'settings' | null;
  onProfile: () => void;
  onSettings: () => void;
  onLogOut: () => Promise<void>;
}) {
  const { t } = useTranslation();

  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null),
    container = useRef<HTMLDivElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target))
        setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  function visit(action: () => void) {
    setOpen(false);
    action();
  }
  return (
    <div
      className="account-menu"
      ref={container}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setOpen(false);
      }}
    >
      <button
        ref={trigger}
        className="profile-button account-trigger"
        type="button"
        aria-label={t('Account menu for {name}', { name: user.displayName })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="profile-avatar" aria-hidden="true">
          {user.displayName.slice(0, 1).toLocaleUpperCase()}
        </span>
        <span className="account-first-name">{user.displayName.split(' ')[0]}</span>
        <ChevronDown className="account-chevron" size={14} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={menu}
          className="account-popover"
          id={id}
          role="menu"
          aria-label={t('Your account')}
          onKeyDown={(event) => {
            const items = [
              ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
                '[role="menuitem"]:not(:disabled)',
              ),
            ];
            const current = items.indexOf(document.activeElement as HTMLButtonElement);
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
              trigger.current?.focus();
            } else if (event.key === 'Tab') {
              event.preventDefault();
              setOpen(false);
              if (event.shiftKey) trigger.current?.focus();
              else {
                const next = [
                  ...document.querySelectorAll<HTMLElement>(
                    'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]',
                  ),
                ].find(
                  (el) =>
                    el.getClientRects().length > 0 &&
                    !container.current?.contains(el) &&
                    Boolean(
                      trigger.current &&
                      trigger.current.compareDocumentPosition(el) &
                        Node.DOCUMENT_POSITION_FOLLOWING,
                    ),
                );
                (next ?? trigger.current)?.focus();
              }
            } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
              event.preventDefault();
              const index =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? items.length - 1
                    : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) %
                      items.length;
              items[index]?.focus();
            }
          }}
        >
          <div className="account-summary" role="presentation">
            <strong>{user.displayName}</strong>
            <span>{user.locality ?? t('Your Aaspaas account')}</span>
          </div>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            aria-current={active === 'profile' ? 'page' : undefined}
            disabled={busy}
            onClick={() => visit(onProfile)}
          >
            <UserRound size={17} aria-hidden="true" />
            <span>{t('My profile')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            aria-current={active === 'settings' ? 'page' : undefined}
            disabled={busy}
            onClick={() => visit(onSettings)}
          >
            <Settings size={17} aria-hidden="true" />
            <span>{t('Settings')}</span>
          </button>
          <div className="account-menu-divider" role="separator" />
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="account-logout"
            disabled={busy}
            onClick={async () => {
              if (busy) return;
              setBusy(true);
              setError('');
              try {
                await onLogOut();
              } catch {
                setError('Could not log out. Please try again.');
              } finally {
                setBusy(false);
              }
            }}
          >
            <LogOut size={17} aria-hidden="true" />
            <span>{busy ? t('Logging out…') : t('Log out')}</span>
          </button>
          {error && (
            <p className="account-menu-error" role="alert">
              {t(error)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
