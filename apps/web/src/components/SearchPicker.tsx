import { createPortal } from 'react-dom';
import { useId, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import { useDialog } from '../hooks/use-dialog';
export type PickerOption = {
  value: string;
  label: string;
  detail?: string;
  search?: string;
  section?: string;
  shortcut?: boolean;
};
type Props = {
  id?: string;
  label: string;
  title?: string;
  value: string;
  options: PickerOption[];
  placeholder: string;
  compact?: boolean;
  triggerLabel?: string;
  onChange: (value: string) => void;
  customOption?: PickerOption;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
};
export function SearchPicker(props: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const selected = [...props.options, ...(props.customOption ? [props.customOption] : [])].find(
    (option) => option.value === props.value,
  );
  const uid = useId();
  return (
    <>
      <button
        type="button"
        id={props.id}
        className={`location-trigger${props.invalid ? ' has-error' : ''}${props.compact ? ' is-compact' : ''}`}
        role="combobox"
        aria-label={props.label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? uid : undefined}
        aria-required={props.required}
        aria-invalid={props.invalid}
        aria-describedby={props.describedBy}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <MapPin size={18} aria-hidden="true" />
        <span className="location-trigger-copy">
          <span>{props.triggerLabel ?? selected?.label ?? props.placeholder}</span>
          {selected?.detail && !props.compact && <small>{selected.detail}</small>}
        </span>
        <ChevronDown size={16} className="location-chevron" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <PickerDialog {...props} dialogId={uid} onClose={() => setOpen(false)} />,
          document.body,
        )}
      <span className="sr-only">{open ? t('Search and choose an option.') : ''}</span>
    </>
  );
}
function PickerDialog({
  dialogId,
  onClose,
  ...props
}: Props & { dialogId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('');
  const [limit, setLimit] = useState(30);
  const sections = [
    ...new Set(
      props.options
        .map((option) => option.section)
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const shortcuts = props.options.filter((option) => option.shortcut);
  const search = query.trim().toLocaleLowerCase();
  const matches = props.options.filter(
    (option) =>
      !option.shortcut &&
      (!section || option.section === section) &&
      `${option.label} ${option.detail ?? ''} ${option.search ?? ''}`
        .toLocaleLowerCase()
        .includes(search),
  );
  function choose(option: PickerOption) {
    props.onChange(option.value);
    onClose();
  }
  function arrow(event: React.KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...dialog.current!.querySelectorAll<HTMLButtonElement>('.location-result')];
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (!buttons.length) return;
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : event.key === 'ArrowDown'
            ? Math.min(current + 1, buttons.length - 1)
            : Math.max(current - 1, 0);
    buttons[next]?.focus();
  }
  return (
    <dialog
      ref={dialog}
      id={dialogId}
      className="location-dialog"
      aria-labelledby={`${dialogId}-title`}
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
      <div className="location-dialog-heading">
        <div>
          <span className="eyebrow">{t('Start nearby')}</span>
          <h2 id={`${dialogId}-title`}>{props.title ?? props.label}</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t('Close location picker')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <label className="location-search">
        <Search size={19} aria-hidden="true" />
        <input
          type="search"
          data-initial-focus
          aria-label={t('Search locations')}
          placeholder={t('Search city, town or district')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(30);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') arrow(event);
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }
          }}
          autoComplete="off"
          maxLength={100}
        />
      </label>
      {shortcuts.length > 0 && (
        <div className="location-shortcuts" aria-label={t('Quick choices')}>
          {shortcuts.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={props.value === option.value}
              onClick={() => choose(option)}
            >
              {option.label}
              {props.value === option.value && <Check size={13} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
      {sections.length > 1 && (
        <div className="location-sections" aria-label={t('Filter locations')}>
          <button
            type="button"
            aria-pressed={!section}
            onClick={() => {
              setSection('');
              setLimit(30);
            }}
          >
            {t('All')}
          </button>
          {sections.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={section === value}
              onClick={() => {
                setSection(value);
                setLimit(30);
              }}
            >
              {value}
            </button>
          ))}
        </div>
      )}
      <div
        className="location-results"
        onKeyDown={arrow}
        role="group"
        aria-label={t('Location results')}
      >
        {matches.slice(0, limit).map((option) => (
          <button
            key={option.value}
            type="button"
            className="location-result"
            aria-pressed={props.value === option.value}
            onClick={() => choose(option)}
          >
            <span className="location-result-icon">
              <MapPin size={17} aria-hidden="true" />
            </span>
            <span>
              <strong>{option.label}</strong>
              {option.detail && <small>{option.detail}</small>}
            </span>
            {props.value === option.value && (
              <Check size={17} className="location-selected" aria-hidden="true" />
            )}
          </button>
        ))}
        {!matches.length && (
          <p className="location-no-results" role="status">
            {t('No matching locations. Try another spelling.')}
          </p>
        )}
        {matches.length > limit && (
          <button
            className="text-button location-more"
            type="button"
            onClick={() => setLimit((value) => value + 30)}
          >
            {t('Show more locations')}
          </button>
        )}
      </div>
      {props.customOption && (
        <button
          className="location-custom"
          type="button"
          onClick={() => choose(props.customOption!)}
        >
          {props.customOption.label}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      )}
      <p className="location-dialog-note">
        {t('Choose an area. Your live location is never shared.')}
      </p>
    </dialog>
  );
}
