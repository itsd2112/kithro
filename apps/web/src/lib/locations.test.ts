import { describe, expect, it } from 'vitest';
import { areaFilters, areaKey, locationCatalog, townsByDistrict } from '../data/locations';
import { translate } from '../i18n';
describe('NCR and Western UP locations', () => {
  it('offers regional suggestions and preserves the original towns', () => {
    expect(townsByDistrict.Bijnor).toEqual(
      expect.arrayContaining(['Bijnor', 'Dhampur', 'Sherkot']),
    );
    expect(townsByDistrict['Gautam Buddha Nagar']).toContain('Noida');
    expect(townsByDistrict['Gautam Buddha Nagar']).toContain('Greater Noida');
    expect(townsByDistrict.Gurugram).toContain('Gurugram');
    expect(townsByDistrict.Ghaziabad).toContain('Ghaziabad');
    expect(townsByDistrict.Saharanpur).toContain('Deoband');
    expect(new Set(locationCatalog.map((place) => place.district)).size).toBe(
      locationCatalog.length,
    );
    for (const place of locationCatalog) {
      expect(place.towns.length).toBeGreaterThan(0);
      for (const name of [place.district, ...place.towns])
        expect(translate('hi', name)).toMatch(/[\u0900-\u097F]/);
    }
  });
  it('defaults signed-in discovery to home and guest discovery to all areas', () => {
    expect(areaFilters(null, { locality: 'मेरा गाँव', district: 'Bijnor' })).toEqual({
      locality: 'मेरा गाँव',
      district: 'Bijnor',
    });
    expect(areaFilters(null, null)).toEqual({});
    expect(areaFilters('', { locality: 'Dhampur', district: 'Bijnor' })).toEqual({});
  });
  it('pairs the selected town with its own district, not the viewer district', () => {
    const filters = { locality: 'Noida', district: 'Gautam Buddha Nagar' };
    expect(areaFilters(areaKey(filters), { locality: 'Dhampur', district: 'Bijnor' })).toEqual(
      filters,
    );
    expect(areaFilters(areaKey({ district: 'Bijnor' }))).toEqual({ district: 'Bijnor' });
    expect(
      areaFilters(areaKey({ locality: 'My custom village', district: 'My district' })),
    ).toEqual({ locality: 'My custom village', district: 'My district' });
    for (const bad of ['bad', 'null', '[]', '{"district":42}', '{"locality":false}'])
      expect(areaFilters(bad)).toEqual({});
  });
});
