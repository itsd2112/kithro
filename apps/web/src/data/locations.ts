// Curated location suggestions, not an exhaustive administrative boundary list.
// Custom towns/villages and districts remain supported by the API and forms.
export type LocationRegion = 'NCR' | 'Western UP';
export const locationCatalog: { district: string; region: LocationRegion; towns: string[] }[] = [
  { district: 'Delhi', region: 'NCR', towns: ['Delhi', 'Dwarka', 'Rohini', 'Saket', 'Najafgarh'] },
  {
    district: 'Gautam Buddha Nagar',
    region: 'NCR',
    towns: ['Noida', 'Greater Noida', 'Dadri', 'Jewar'],
  },
  {
    district: 'Ghaziabad',
    region: 'NCR',
    towns: ['Ghaziabad', 'Indirapuram', 'Loni', 'Modinagar', 'Muradnagar'],
  },
  { district: 'Gurugram', region: 'NCR', towns: ['Gurugram', 'Sohna', 'Pataudi'] },
  { district: 'Faridabad', region: 'NCR', towns: ['Faridabad', 'Ballabhgarh'] },
  { district: 'Sonipat', region: 'NCR', towns: ['Sonipat', 'Gohana'] },
  { district: 'Panipat', region: 'NCR', towns: ['Panipat', 'Samalkha'] },
  { district: 'Rohtak', region: 'NCR', towns: ['Rohtak', 'Meham'] },
  { district: 'Jhajjar', region: 'NCR', towns: ['Jhajjar', 'Bahadurgarh'] },
  { district: 'Rewari', region: 'NCR', towns: ['Rewari', 'Bawal'] },
  { district: 'Palwal', region: 'NCR', towns: ['Palwal', 'Hodal'] },
  { district: 'Nuh', region: 'NCR', towns: ['Nuh', 'Ferozepur Jhirka'] },
  { district: 'Karnal', region: 'NCR', towns: ['Karnal', 'Gharaunda'] },
  { district: 'Jind', region: 'NCR', towns: ['Jind', 'Narwana'] },
  { district: 'Bhiwani', region: 'NCR', towns: ['Bhiwani'] },
  { district: 'Charkhi Dadri', region: 'NCR', towns: ['Charkhi Dadri'] },
  { district: 'Mahendragarh', region: 'NCR', towns: ['Mahendragarh', 'Narnaul'] },
  { district: 'Alwar', region: 'NCR', towns: ['Alwar'] },
  { district: 'Bharatpur', region: 'NCR', towns: ['Bharatpur'] },
  { district: 'Meerut', region: 'NCR', towns: ['Meerut', 'Sardhana', 'Mawana'] },
  { district: 'Hapur', region: 'NCR', towns: ['Hapur', 'Pilkhuwa', 'Garhmukteshwar'] },
  { district: 'Bulandshahr', region: 'NCR', towns: ['Bulandshahr', 'Khurja', 'Sikandrabad'] },
  { district: 'Baghpat', region: 'NCR', towns: ['Baghpat', 'Baraut'] },
  { district: 'Muzaffarnagar', region: 'NCR', towns: ['Muzaffarnagar', 'Khatauli'] },
  { district: 'Shamli', region: 'NCR', towns: ['Shamli', 'Kairana'] },
  {
    district: 'Bijnor',
    region: 'Western UP',
    towns: ['Bijnor', 'Dhampur', 'Sherkot', 'Najibabad', 'Nagina', 'Chandpur', 'Nehtaur'],
  },
  { district: 'Moradabad', region: 'Western UP', towns: ['Moradabad', 'Thakurdwara', 'Bilari'] },
  { district: 'Amroha', region: 'Western UP', towns: ['Amroha', 'Gajraula', 'Hasanpur'] },
  { district: 'Saharanpur', region: 'Western UP', towns: ['Saharanpur', 'Deoband', 'Gangoh'] },
  { district: 'Rampur', region: 'Western UP', towns: ['Rampur', 'Bilaspur', 'Tanda'] },
  { district: 'Sambhal', region: 'Western UP', towns: ['Sambhal', 'Chandausi', 'Bahjoi'] },
  { district: 'Bareilly', region: 'Western UP', towns: ['Bareilly', 'Aonla', 'Baheri'] },
  { district: 'Budaun', region: 'Western UP', towns: ['Budaun', 'Ujhani', 'Bisauli'] },
  { district: 'Pilibhit', region: 'Western UP', towns: ['Pilibhit', 'Puranpur', 'Bisalpur'] },
  { district: 'Shahjahanpur', region: 'Western UP', towns: ['Shahjahanpur', 'Tilhar'] },
  { district: 'Aligarh', region: 'Western UP', towns: ['Aligarh', 'Khair', 'Atrauli'] },
  { district: 'Hathras', region: 'Western UP', towns: ['Hathras', 'Sikandra Rao'] },
  { district: 'Mathura', region: 'Western UP', towns: ['Mathura', 'Vrindavan', 'Goverdhan'] },
  { district: 'Agra', region: 'Western UP', towns: ['Agra', 'Fatehpur Sikri', 'Achhnera'] },
  { district: 'Firozabad', region: 'Western UP', towns: ['Firozabad', 'Tundla', 'Shikohabad'] },
  { district: 'Etah', region: 'Western UP', towns: ['Etah', 'Jalesar'] },
  { district: 'Kasganj', region: 'Western UP', towns: ['Kasganj', 'Soron'] },
  { district: 'Mainpuri', region: 'Western UP', towns: ['Mainpuri'] },
];
export const locationRegions: LocationRegion[] = ['NCR', 'Western UP'];
export const townsByDistrict: Record<string, string[]> = Object.fromEntries(
  locationCatalog.map((place) => [place.district, place.towns]),
);
export type AreaFilters = { locality?: string; district?: string };
export function areaKey(filters: AreaFilters): string {
  return filters.locality || filters.district ? JSON.stringify(filters) : '';
}
export function areaFilters(
  value: string | null,
  home?: { locality: string | null; district: string | null } | null,
): AreaFilters {
  if (value === null)
    return home
      ? {
          ...(home.locality ? { locality: home.locality } : {}),
          ...(home.district ? { district: home.district } : {}),
        }
      : {};
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const input = parsed as Record<string, unknown>;
    return {
      ...(typeof input.locality === 'string' && input.locality ? { locality: input.locality } : {}),
      ...(typeof input.district === 'string' && input.district ? { district: input.district } : {}),
    };
  } catch {
    return {};
  }
}
