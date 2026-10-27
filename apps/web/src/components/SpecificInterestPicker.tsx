import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  specificInterestCatalog,
  maxSpecificInterests,
  type Interest,
  type SpecificInterest,
} from '@aaspaas/contracts';
import { FieldError } from './FormFields';
export function SpecificInterestPicker({
  categories,
  selected,
  onChange,
  error,
}: {
  categories: Interest[];
  selected: SpecificInterest[];
  onChange: (value: SpecificInterest[]) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const groupName = useId();

  if (!categories.length) return null;
  return (
    <fieldset className="specific-picker" aria-describedby="specific-hint specific-error">
      <legend>
        {t('Any specific interests? ')}
        <span className="optional-label">{t('Optional')}</span>
      </legend>
      <p id="specific-hint">{t('Choose a few to find more relevant people. You can skip this.')}</p>
      {categories.map((category) => (
        <details className="specific-category" name={groupName} key={category}>
          <summary>
            <span>{category === 'Study' ? t('Study & exams') : t(category)}</span>
            <small>
              {
                specificInterestCatalog.filter(
                  (item) => item.category === category && selected.includes(item.id),
                ).length
              }{' '}
              {t('selected')}
            </small>
            <ChevronDown size={15} aria-hidden="true" />
          </summary>
          <div>
            {specificInterestCatalog
              .filter((item) => item.category === category)
              .map((item) => {
                const checked = selected.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`specific-option ${checked ? 'is-selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      name="specificInterests"
                      value={item.id}
                      checked={checked}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'specific-error' : undefined}
                      disabled={!checked && selected.length >= maxSpecificInterests}
                      onChange={(event) =>
                        onChange(
                          event.target.checked
                            ? [...selected, item.id]
                            : selected.filter((id) => id !== item.id),
                        )
                      }
                    />
                    <span>{t(item.label)}</span>
                  </label>
                );
              })}
          </div>
        </details>
      ))}
      <p className="specific-count" role="status">
        {selected.length}/{maxSpecificInterests}
        {t(' selected')}
        {selected.length >= maxSpecificInterests ? t(' · Unselect one to add another.') : ''}
      </p>
      <FieldError id="specific-error" message={error} />
    </fieldset>
  );
}
