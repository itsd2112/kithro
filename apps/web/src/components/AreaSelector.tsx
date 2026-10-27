import { useTranslation, translate } from '../i18n';
import { areaFilters, areaKey, locationCatalog } from '../data/locations';
import { SearchPicker, type PickerOption } from './SearchPicker';
export function AreaSelector({
  value,
  onChange,
  home,
  label,
  compact = false,
}: {
  value: string | null;
  onChange: (value: string) => void;
  home: { locality: string | null; district: string | null } | null;
  label: string;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const current = areaFilters(value, home);
  const homeKey = areaKey(areaFilters(null, home));
  const options: PickerOption[] = [];
  if (homeKey)
    options.push({
      value: homeKey,
      label: t('My area'),
      detail: [home?.locality, home?.district]
        .filter(Boolean)
        .map((name) => t(name!))
        .join(' · '),
      shortcut: true,
    });
  if (home?.district && home.locality)
    options.push({
      value: areaKey({ district: home.district }),
      label: t('My district'),
      detail: t(home.district),
      shortcut: true,
    });
  options.push({ value: '', label: t('All areas'), detail: t('NCR & Western UP'), shortcut: true });
  for (const place of locationCatalog) {
    const districtKey = areaKey({ district: place.district });
    options.push({
      value: districtKey,
      label: t('All of {district}', { district: t(place.district) }),
      detail: t('All towns and villages'),
      search: `${place.district} ${translate('hi', place.district)}`,
      section: t(place.region),
    });
    for (const town of place.towns) {
      const key = areaKey({ locality: town, district: place.district });
      options.push({
        value: key,
        label: t(town),
        detail: [t(place.district), t(place.region)].join(' · '),
        search: `${town} ${translate('hi', town)} ${place.district} ${translate('hi', place.district)}${town === 'Gurugram' ? ' Gurgaon' : ''}`,
        section: t(place.region),
      });
    }
  }
  return (
    <SearchPicker
      compact={compact}
      triggerLabel={
        compact
          ? current.locality
            ? t(current.locality)
            : current.district
              ? t('All of {district}', { district: t(current.district) })
              : t('All areas')
          : undefined
      }
      label={label}
      title={t('Choose your area')}
      value={value ?? homeKey}
      onChange={onChange}
      options={options}
      placeholder={t('Choose your area')}
    />
  );
}
