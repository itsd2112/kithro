import { SearchPicker } from './SearchPicker';
import { townsByDistrict as towns, locationCatalog } from '../data/locations';
import { useTranslation, translate } from '../i18n';
import { useState } from 'react';
import { indiaCalendarDate } from '@aaspaas/contracts';
export type FieldErrors = Record<string, string>;
export function FieldError({ id, message }: { id: string; message?: string }) {
  const { t } = useTranslation();

  return message ? (
    <p className="field-error" id={id}>
      {t(message)}
    </p>
  ) : null;
}
export function focusFirstError(form: HTMLFormElement) {
  requestAnimationFrame(() => {
    const field = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    const details = field?.closest('details');
    if (details) details.open = true;
    field?.focus();
    field?.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
}
export function LocationFields({
  prefix = '',
  locality,
  district,
  onLocality,
  onDistrict,
  errors = {},
}: {
  prefix?: string;
  locality: string;
  district: string;
  onLocality: (value: string) => void;
  onDistrict: (value: string) => void;
  errors?: FieldErrors;
}) {
  const { t } = useTranslation();

  const id = (name: string) => (prefix ? `${prefix}-${name}` : name);
  const knownDistrict = Object.hasOwn(towns, district);
  const options = knownDistrict ? towns[district]! : [];
  const [customDistrict, setCustomDistrict] = useState(Boolean(district && !knownDistrict));
  const [customTown, setCustomTown] = useState(Boolean(locality && !options.includes(locality)));
  return (
    <div className="form-row location-fields">
      <div>
        <label className="form-label" htmlFor={id('district-select')}>
          {t('District / city ')}
          <span className="label-translation">ज़िला / शहर</span>
        </label>
        <SearchPicker
          id={id('district-select')}
          label={t('Choose district or city')}
          required
          value={customDistrict ? 'other' : district}
          invalid={Boolean(errors.district && !customDistrict)}
          describedBy={errors.district ? id('district-error') : undefined}
          placeholder={t('Choose district')}
          options={locationCatalog.map((place) => ({
            value: place.district,
            label: t(place.district),
            detail: t(place.region),
            search: `${place.district} ${translate('hi', place.district)}`,
            section: t(place.region),
          }))}
          customOption={{ value: 'other', label: t('Other district — type its name') }}
          onChange={(value) => {
            setCustomDistrict(value === 'other');
            onDistrict(value === 'other' ? '' : value);
            if (!customTown) onLocality('');
          }}
        />

        {customDistrict && (
          <>
            <label className="form-label custom-location-label" htmlFor={id('district')}>
              {t('Your district name')}
            </label>
            <input
              id={id('district')}
              name="district"
              autoComplete="address-level2"
              value={district}
              maxLength={100}
              placeholder={t('Type your district')}
              aria-invalid={Boolean(errors.district)}
              aria-describedby={errors.district ? id('district-error') : undefined}
              onChange={(e) => onDistrict(e.target.value)}
            />
          </>
        )}
        <FieldError id={id('district-error')} message={errors.district} />
      </div>
      <div>
        <label className="form-label" htmlFor={id('locality-select')}>
          {t('Town or village ')}
          <span className="label-translation">शहर / गाँव</span>
        </label>
        <select
          id={id('locality-select')}
          name="localityChoice"
          aria-required="true"
          value={customTown ? 'other' : locality}
          aria-invalid={Boolean(errors.locality && !customTown)}
          aria-describedby={`${id('locality-hint')}${errors.locality ? ' ' + id('locality-error') : ''}`}
          onChange={(e) => {
            const value = e.target.value;
            setCustomTown(value === 'other');
            onLocality(value === 'other' ? '' : value);
          }}
        >
          <option value="">{t('Choose town or village')}</option>
          {options.map((v) => (
            <option key={v} value={v}>
              {t(v)}
            </option>
          ))}
          <option value="other">{t('My town / village isn’t listed')}</option>
        </select>
        {customTown && (
          <>
            <label className="form-label custom-location-label" htmlFor={id('locality')}>
              {t('Your town or village name')}
            </label>
            <input
              id={id('locality')}
              name="locality"
              autoComplete="address-level3"
              value={locality}
              maxLength={100}
              placeholder={t('Type in English or Hindi')}
              aria-invalid={Boolean(errors.locality)}
              aria-describedby={`${id('locality-hint')}${errors.locality ? ' ' + id('locality-error') : ''}`}
              onChange={(e) => onLocality(e.target.value)}
            />
          </>
        )}
        <p className="field-hint" id={id('locality-hint')}>
          {t('Not listed? Choose the last option and type its name.')}
        </p>
        <FieldError id={id('locality-error')} message={errors.locality} />
      </div>
    </div>
  );
}
export function BirthDateField({
  required = false,
  value,
  onChange,
  error,
}: {
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const { t } = useTranslation();

  const parts = value.split('-');
  const year = parts[0] ?? '',
    month = parts[1] ?? '',
    day = parts[2] ?? '';
  const nowYear = Number(indiaCalendarDate().slice(0, 4));
  function change(index: number, next: string) {
    const nextParts = [year, month, day];
    nextParts[index] = next;
    onChange(nextParts.every((v) => !v) ? '' : nextParts.join('-'));
  }
  return (
    <fieldset className="birthday-field">
      <legend className="form-label">
        {t('Date of birth ')}
        <span className="optional-label">
          {required ? t('Required · 18+') : t('Optional · जन्म तिथि')}
        </span>
      </legend>
      <div className="birthday-selects">
        {[
          {
            label: 'Day',
            value: day,
            index: 2,
            values: Array.from({ length: 31 }, (_, i) => ({
              value: String(i + 1).padStart(2, '0'),
              label: String(i + 1),
            })),
          },
          {
            label: 'Month',
            value: month,
            index: 1,
            values: [
              'January',
              'February',
              'March',
              'April',
              'May',
              'June',
              'July',
              'August',
              'September',
              'October',
              'November',
              'December',
            ].map((label, i) => ({ value: String(i + 1).padStart(2, '0'), label })),
          },
          {
            label: 'Year',
            value: year,
            index: 0,
            values: Array.from({ length: 131 }, (_, i) => ({
              value: String(nowYear - i),
              label: String(nowYear - i),
            })),
          },
        ].map((item) => (
          <div key={item.label}>
            <label className="sr-only" htmlFor={`birth-${item.label.toLowerCase()}`}>
              {t('Birth ' + item.label.toLowerCase())}
            </label>
            <select
              id={`birth-${item.label.toLowerCase()}`}
              aria-required={required}
              value={item.value}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'birth-date-hint birth-date-error' : 'birth-date-hint'}
              onChange={(e) => change(item.index, e.target.value)}
            >
              <option value="">{t(item.label)}</option>
              {item.values.map((v) => (
                <option key={v.value} value={v.value}>
                  {t(v.label)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <FieldError id="birth-date-error" message={error} />
      {value && !required && (
        <button className="text-button clear-birthday" type="button" onClick={() => onChange('')}>
          {t('Clear birthday')}
        </button>
      )}
    </fieldset>
  );
}
