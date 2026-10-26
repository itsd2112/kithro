import { useTranslation } from '../i18n';
import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Monitor, Moon, Sun } from 'lucide-react';
type Preference = 'system' | 'light' | 'dark';
const preference = (value: string | null | undefined): Preference =>
  value === 'light' || value === 'dark' ? value : 'system';
function apply(value: Preference, systemDark: boolean) {
  const theme = value === 'system' ? (systemDark ? 'dark' : 'light') : value;
  document.documentElement.dataset.themePreference = value;
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#211f23' : '#faf9f6');
}
export function useAppearance() {
  const [mode, setMode] = useState<Preference>(() =>
    preference(document.documentElement.dataset.themePreference),
  );
  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => apply(mode, system.matches);
    update();
    system.addEventListener('change', update);
    const sync = (event: StorageEvent) => {
      if (event.key === 'aaspaas.theme' || event.key === null) setMode(preference(event.newValue));
    };
    const samePage = (event: Event) => {
      if (event instanceof CustomEvent) setMode(preference(event.detail));
    };
    window.addEventListener('aaspaas:theme-change', samePage);
    window.addEventListener('storage', sync);
    return () => {
      system.removeEventListener('change', update);
      window.removeEventListener('storage', sync);
      window.removeEventListener('aaspaas:theme-change', samePage);
    };
  }, [mode]);
  return [mode, setMode] as const;
}

export function ThemeSelector() {
  const { t } = useTranslation();

  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [mode, setMode] = useAppearance();
  const choices = [
    { value: 'light', label: 'Light', detail: 'A light background', icon: Sun },
    { value: 'dark', label: 'Dark', detail: 'A dark background', icon: Moon },
    { value: 'system', label: 'System', detail: 'Match your device', icon: Monitor },
  ] as const;
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target))
        setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  function choose(next: Preference) {
    setMode(next);
    setOpen(false);
    apply(next, window.matchMedia('(prefers-color-scheme: dark)').matches);
    try {
      localStorage.setItem('aaspaas.theme', next);
    } catch {
      /* Keep the selection for this visit. */
    }
    window.dispatchEvent(new CustomEvent('aaspaas:theme-change', { detail: next }));
    trigger.current?.focus();
  }
  const Icon = mode === 'system' ? Monitor : mode === 'dark' ? Moon : Sun;
  return (
    <div
      className="theme-selector"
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
        className="theme-trigger"
        type="button"
        aria-label={t('Appearance: {mode}', {
          mode: t(mode.charAt(0).toUpperCase() + mode.slice(1)),
        })}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Icon size={16} aria-hidden="true" />
        <span>{t(mode.charAt(0).toUpperCase() + mode.slice(1))}</span>
        <ChevronDown className="theme-chevron" size={14} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={menu}
          id={menuId}
          className="theme-menu"
          role="menu"
          aria-label={t('Appearance')}
          onKeyDown={(event) => {
            const items = [
              ...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'),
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
              const next = event.shiftKey
                ? trigger.current
                : [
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
            } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
              const index = choices.findIndex((choice) =>
                choice.label.toLowerCase().startsWith(event.key.toLowerCase()),
              );
              if (index >= 0) {
                event.preventDefault();
                items[index]?.focus();
              }
            }
          }}
        >
          <p className="theme-menu-title">{t('Appearance')}</p>
          {choices.map((choice) => {
            const OptionIcon = choice.icon;
            return (
              <button
                key={choice.value}
                type="button"
                role="menuitemradio"
                aria-checked={mode === choice.value}
                tabIndex={-1}
                className="theme-option"
                onClick={() => choose(choice.value)}
              >
                <span className="theme-option-icon">
                  <OptionIcon size={18} aria-hidden="true" />
                </span>
                <span className="theme-option-copy">
                  <strong>{t(choice.label)}</strong>
                  <small>{t(choice.detail)}</small>
                </span>
                <Check className="theme-option-check" size={16} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
