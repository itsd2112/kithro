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
  if (!categories.length) return null;
  return (
    <fieldset className="specific-picker" aria-describedby="specific-hint specific-error">
      <legend>
        Any specific interests? <span className="optional-label">Optional</span>
      </legend>
      <p id="specific-hint">Choose a few to find more relevant people. You can skip this.</p>
      {categories.map((category) => (
        <fieldset className="specific-category" key={category}>
          <legend>{category === 'Study' ? 'Study & exams' : category}</legend>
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
                    <span>{item.label}</span>
                  </label>
                );
              })}
          </div>
        </fieldset>
      ))}
      <p className="specific-count" role="status">
        {selected.length}/{maxSpecificInterests} selected
        {selected.length >= maxSpecificInterests ? ' · Unselect one to add another.' : ''}
      </p>
      <FieldError id="specific-error" message={error} />
    </fieldset>
  );
}
