import { describe, expect, it } from 'vitest';
import {
  ageInYears,
  indiaCalendarDate,
  profileInputSchema,
  pilotProfileInputSchema,
} from '@aaspaas/contracts';

describe('profile age and gender', () => {
  it('calculates birthday boundaries using the India calendar rather than the machine timezone', () => {
    const now = new Date('2026-10-24T20:00:00Z');
    expect(indiaCalendarDate(now)).toBe('2026-10-25');
    expect(ageInYears('2008-10-25', now)).toBe(18);
    expect(ageInYears('2008-10-26', now)).toBe(17);
    expect(ageInYears('2008-10-24', now)).toBe(18);
  });
  it('handles leap birthdays, missing dates and invalid/future dates', () => {
    expect(ageInYears('2004-02-29', new Date('2026-02-28T06:00:00Z'))).toBe(21);
    expect(ageInYears('2004-02-29', new Date('2026-03-01T06:00:00Z'))).toBe(22);
    expect(ageInYears(null)).toBe(null);
    expect(ageInYears('2023-02-29')).toBe(null);
    expect(ageInYears('9999-01-01')).toBe(null);
    expect(ageInYears('not-a-date')).toBe(null);
  });
  it('requires a real adult birthday for pilot participation, without requiring gender', () => {
    const profile = {
      displayName: 'Neha',
      locality: 'Dhampur',
      district: 'Bijnor',
      interests: ['Study'],
    };
    for (const birthDate of [undefined, null, '2015-01-01', '2023-02-29', '9999-01-01']) {
      expect(pilotProfileInputSchema.safeParse({ ...profile, birthDate, age: 25 }).success).toBe(
        false,
      );
    }
    expect(pilotProfileInputSchema.safeParse({ ...profile, birthDate: '2000-05-15' }).success).toBe(
      true,
    );
  });
  it('keeps details optional and rejects caller-supplied age as an authoritative profile field', () => {
    const profile = {
      displayName: 'Neha',
      locality: 'Dhampur',
      district: 'Bijnor',
      interests: ['Study'],
    };
    expect(profileInputSchema.safeParse(profile).success).toBe(true);
    expect(
      profileInputSchema.safeParse({ ...profile, birthDate: null, gender: null }).success,
    ).toBe(true);
    expect(profileInputSchema.safeParse({ ...profile, gender: 'non_binary' }).success).toBe(true);
    expect(profileInputSchema.safeParse({ ...profile, gender: 'unknown' }).success).toBe(false);
    const parsed = profileInputSchema.parse({ ...profile, age: 45 });
    expect('age' in parsed).toBe(false);
  });
});
