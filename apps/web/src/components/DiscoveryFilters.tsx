import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SlidersHorizontal, X, BookOpen, Dumbbell, Trophy, Sparkles, Sprout } from 'lucide-react';
import {
  interestSchema,
  specificInterestCatalog,
  specificInterestLabel,
  type Interest,
  type SpecificInterest,
} from '@aaspaas/contracts';
import { useTranslation } from '../i18n';
import { useDialog } from '../hooks/use-dialog';
export type DiscoveryCriteria = { interest: Interest | 'All'; topic: SpecificInterest | 'All' };
export function DiscoveryFilters({
  value,
  onChange,
  children,
  area,
}: {
  value: DiscoveryCriteria;
  onChange: (value: DiscoveryCriteria) => void;
  children: ReactNode;
  area?: ReactNode;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = Number(value.interest !== 'All') + Number(value.topic !== 'All');
  const quick: (Interest | 'All')[] = ['All', 'Study', 'Fitness', 'Sports', 'Learning', 'Hobbies'];
  return (
    <div className="discovery-controls">
      <div className="discovery-toolbar">
        {area && <div className="discovery-area">{area}</div>}
        {children}
        <button
          className="discovery-filter-trigger"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <SlidersHorizontal size={17} aria-hidden="true" />
          {t('Filters')}
          {count > 0 && <span>{count}</span>}
        </button>
      </div>
      <div className="discovery-interests" role="group" aria-label={t('Filter people by interest')}>
        {quick.map((interest) => {
          const Icon =
            interest === 'Study'
              ? BookOpen
              : interest === 'Fitness'
                ? Dumbbell
                : interest === 'Sports'
                  ? Trophy
                  : interest === 'Learning'
                    ? Sparkles
                    : interest === 'Hobbies'
                      ? Sprout
                      : null;
          return (
            <button
              type="button"
              key={interest}
              aria-pressed={value.interest === interest}
              onClick={() => onChange({ interest, topic: 'All' })}
            >
              {Icon && <Icon size={14} aria-hidden="true" />}
              {interest === 'All' ? t('For you') : interest === 'Study' ? t('Study') : t(interest)}
            </button>
          );
        })}
      </div>
      {value.topic !== 'All' && (
        <div className="discovery-active-topic">
          <span>{t(specificInterestLabel(value.topic))}</span>
          <button
            type="button"
            aria-label={t('Remove specific interest filter')}
            onClick={() => onChange({ ...value, topic: 'All' })}
          >
            <X size={13} />
          </button>
        </div>
      )}
      {open &&
        createPortal(
          <FilterDialog
            value={value}
            onApply={(next) => {
              onChange(next);
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </div>
  );
}
function FilterDialog({
  value,
  onApply,
  onClose,
}: {
  value: DiscoveryCriteria;
  onApply: (value: DiscoveryCriteria) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  const [draft, setDraft] = useState(value);
  return (
    <dialog
      ref={dialog}
      className="discovery-filter-dialog"
      aria-labelledby="discovery-filter-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) {
          const rect = dialog.current.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose();
        }
      }}
    >
      <div className="discovery-filter-heading">
        <div>
          <h2 id="discovery-filter-title">{t('Filters')}</h2>
          <p>{t('Find a shared interest to start with.')}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t('Close filters')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <label className="discovery-dialog-field">
        <span>{t('Interest')}</span>
        <select
          data-initial-focus
          aria-label={t('Interest')}
          value={draft.interest}
          onChange={(event) =>
            setDraft({ interest: event.target.value as Interest | 'All', topic: 'All' })
          }
        >
          <option value="All">{t('All interests')}</option>
          {interestSchema.options.map((interest) => (
            <option key={interest} value={interest}>
              {interest === 'Study' ? t('Study & exams') : t(interest)}
            </option>
          ))}
        </select>
      </label>
      <label className="discovery-dialog-field">
        <span>{t('Specific interest')}</span>
        <select
          aria-label={t('Specific interest')}
          value={draft.topic}
          onChange={(event) =>
            setDraft({ ...draft, topic: event.target.value as SpecificInterest | 'All' })
          }
        >
          <option value="All">{t('All specific interests')}</option>
          {interestSchema.options
            .filter((category) => draft.interest === 'All' || category === draft.interest)
            .map((category) => (
              <optgroup
                key={category}
                label={category === 'Study' ? t('Study & exams') : t(category)}
              >
                {specificInterestCatalog
                  .filter((topic) => topic.category === category)
                  .map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {t(topic.label)}
                    </option>
                  ))}
              </optgroup>
            ))}
        </select>
      </label>
      <div className="discovery-filter-footer">
        <button
          type="button"
          className="text-button"
          onClick={() => setDraft({ interest: 'All', topic: 'All' })}
        >
          {t('Reset filters')}
        </button>
        <button type="button" className="primary-button" onClick={() => onApply(draft)}>
          {t('Apply filters')}
        </button>
      </div>
    </dialog>
  );
}
