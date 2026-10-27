import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createGroupInputSchema,
  profileInputSchema,
  specificInterestsForCategories,
} from '@aaspaas/contracts';
import { GroupImage } from '../components/GroupImage';

const profile = { displayName: 'Neha', locality: 'Dhampur', district: 'Bijnor' };
describe('beauty and wedding communities', () => {
  it.each([
    ['Beauty & grooming', 'mehendi'],
    ['Weddings & celebrations', 'wedding-planning'],
  ] as const)('supports %s in profiles, group creation and group icons', (interest, topic) => {
    expect(
      profileInputSchema.safeParse({
        ...profile,
        interests: [interest],
        specificInterests: [topic],
      }).success,
    ).toBe(true);
    expect(
      createGroupInputSchema.safeParse({
        requestId: '00000000-0000-4000-8000-000000000001',
        name: 'Local community',
        description: 'Learn and plan together locally.',
        interest,
        locality: profile.locality,
        district: profile.district,
      }).success,
    ).toBe(true);
    expect(renderToStaticMarkup(<GroupImage group={{ id: 'new-group', interest }} />)).toContain(
      '<svg',
    );
  });
  it('rejects mismatched specific interests and prunes them when their category is removed', () => {
    expect(
      profileInputSchema.safeParse({
        ...profile,
        interests: ['Beauty & grooming'],
        specificInterests: ['wedding-planning'],
      }).success,
    ).toBe(false);
    expect(
      specificInterestsForCategories(['mehendi', 'wedding-planning'], ['Weddings & celebrations']),
    ).toEqual(['wedding-planning']);
  });
});
