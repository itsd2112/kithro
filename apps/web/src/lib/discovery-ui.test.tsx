import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Person, AccountProfile } from '@aaspaas/contracts';
import { PeopleWelcome } from '../components/PeopleWelcome';
import { PersonProfileDialog } from '../components/PersonProfileDialog';
import { PersonCard } from '../components/PersonCard';
import { DiscoveryFilters } from '../components/DiscoveryFilters';
const person: Person = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'QA Person',
  age: 24,
  locality: 'Dhampur',
  district: 'Bijnor',
  gender: 'female',
  interests: ['Fitness'],
  sharedInterests: ['Fitness'],
  specificInterests: ['gym', 'running'],
  sharedSpecificInterests: ['gym'],
  purpose: 'An evening workout partner.',
  connectionId: null,
  status: 'none',
};
const account: AccountProfile = {
  ...person,
  email: 'qa@example.invalid',
  birthDate: '2000-01-01',
  onboarded: true,
  connectionPreference: null,
  discoverable: true,
  connectionPurpose: person.purpose,
};
const card = (value: Person) =>
  renderToStaticMarkup(
    <PersonCard person={value} busy={false} onAction={() => {}} onChat={() => {}} />,
  );
describe('people-first dashboard', () => {
  it('uses the chosen guest tagline and a compact signed-in welcome', () => {
    const props = { area: null, setArea: () => {}, loading: false, onSignIn: () => {} };
    const guest = renderToStaticMarkup(<PeopleWelcome {...props} />);
    expect(guest).toContain('Your kind of people.');
    expect(guest).toContain('Closer.');
    const signed = renderToStaticMarkup(<PeopleWelcome {...props} user={account} />);
    expect(signed).toContain('Your kind of people.');
    expect(signed).toContain('Dhampur');
    expect(signed).not.toContain('guest-hero');
    expect(signed).toContain('Closer.');
  });
  it('shows active advanced filters without exposing the drawer by default', () => {
    const html = renderToStaticMarkup(
      <DiscoveryFilters value={{ interest: 'Learning', topic: 'coding' }} onChange={() => {}}>
        <input aria-label="Search" />
      </DiscoveryFilters>,
    );
    expect(html).toContain('Learning');
    expect(html).toContain('Coding');
    expect(html).toContain('Remove specific interest filter');
    expect(html).not.toContain('<dialog');
  });
  it('offers Connect before acceptance and Chat only for an accepted relationship', () => {
    expect(card(person)).toContain('Connect</button>');
    expect(card(person)).not.toContain('Chat</button>');
    const accepted = card({ ...person, status: 'accepted', connectionId: person.id });
    expect(accepted).toContain('Chat</button>');
    expect(accepted).not.toContain('Connect</button>');
  });
  it('explains only real shared interests rather than unshared profile topics', () => {
    const html = card({ ...person, sharedSpecificInterests: [] });
    expect(html).toContain('Fitness in common');
    expect(html).not.toContain('Gym in common');
    expect(card(person)).toContain('Gym in common');
  });
  it('keeps the full introduction and exposes a separate profile detail action', () => {
    const html = card(person);
    expect(html).toContain(person.purpose);
    expect(html).toContain('Running');
    expect(html).toContain('aria-label="More about QA Person"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain('<dialog');
  });
  it('shows all public interests in details without exposing account-only fields', () => {
    const html = renderToStaticMarkup(
      <PersonProfileDialog
        person={{ ...account, ...person, specificInterests: ['gym', 'running', 'yoga'] }}
        initials="QP"
        tone={0}
        origin={{ x: 0, y: 0, width: 300, height: 350 }}
        onClose={() => {}}
      >
        <button>Connect</button>
      </PersonProfileDialog>,
    );
    expect(html).toContain('Yoga');
    expect(html).toContain('Running');
    expect(html).toContain('Woman');
    expect(html).toContain('Close profile details');
    expect(html).not.toContain(account.email);
    expect(html).not.toContain(account.birthDate);
  });
  it('keeps outgoing, incoming and cooldown actions distinct', () => {
    const outgoing = card({ ...person, status: 'outgoing' });
    expect(outgoing).toContain('Request sent');
    expect(outgoing).toContain('Cancel request');
    expect(outgoing).not.toContain('Chat</button>');
    expect(card({ ...person, status: 'incoming' })).toContain('Accept request');
    const cooldown = card({ ...person, status: 'cooldown' });
    expect(cooldown).toContain('You can reconnect after seven days');
    expect(cooldown).not.toContain('Connect</button>');
  });
});
