import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { AccountProfile } from '@aaspaas/contracts';
import { ProfileOnboarding } from '../components/ProfileOnboarding';
const user: AccountProfile = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'qa@example.invalid',
  displayName: 'QA Profile',
  locality: 'Dhampur',
  district: 'Bijnor',
  interests: ['Study', 'Fitness'],
  specificInterests: ['ssc', 'gym'],
  onboarded: true,
  birthDate: '2000-01-01',
  age: 26,
  gender: 'female',
  connectionPreference: 'any',
  discoverable: true,
  connectionPurpose: 'Practise questions with a study partner.',
};
function render(profile: AccountProfile) {
  return renderToStaticMarkup(
    <ProfileOnboarding
      user={profile}
      csrfToken="test"
      onSaved={() => {}}
      onSignOut={async () => {}}
      onBack={() => {}}
    />,
  );
}
describe('compact profile overview', () => {
  it('starts existing members with summaries, without exposing a full edit form', () => {
    const html = render(user);
    for (const text of [
      'Basic details',
      'Your interests',
      'Connections',
      'QA Profile',
      'Dhampur',
      'SSC preparation',
      'Discovery on',
    ])
      expect(html).toContain(text);
    expect(html).not.toContain('id="display-name"');
    expect(html).not.toContain('id="birth-day"');
    expect(html).not.toContain('id="connection-purpose"');
    expect(html).not.toContain('name="specificInterests"');
    expect(html).not.toContain('Save changes');
  });
  it('keeps first signup requirements and private birthday visible for incomplete accounts', () => {
    const html = render({ ...user, onboarded: false, discoverable: false });
    expect(html).toContain('id="display-name"');
    expect(html).toContain('id="birth-day"');
    expect(html).toContain('Required · 18+');
    expect(html).toContain('Save &amp; continue');
    expect(html).not.toContain('profile-section-card');
    expect(html).not.toContain('id="gender"');
    expect(html).not.toContain('id="connection-purpose"');
  });
  it('shows the private-discovery status accurately for opted-out members', () => {
    const html = render({ ...user, discoverable: false, connectionPurpose: 'Old hidden purpose' });
    expect(html).toContain('Discovery off');
    expect(html).not.toContain('Old hidden purpose');
    expect(html).not.toContain('id="connection-preference"');
  });
});
