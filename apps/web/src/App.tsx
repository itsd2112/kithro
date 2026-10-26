import { ReportProvider } from './components/Reporting';
import { AppNavigation, type AppSection } from './components/AppNavigation';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Dumbbell, MapPin, Search, Users, Compass } from 'lucide-react';
import {
  interestSchema,
  specificInterestCatalog,
  type SpecificInterest,
  type Interest,
  type Person,
  type PeopleList,
} from '@aaspaas/contracts';
import { useAuth } from './hooks/use-auth';
import { SignInDialog } from './components/SignInDialog';
import { ProfileOnboarding } from './components/ProfileOnboarding';
import { ConfirmConnectionDialog } from './components/ConfirmConnectionDialog';
import { PersonCard } from './components/PersonCard';
import { DirectChat } from './components/DirectChat';
import { getPeople, connectionAction } from './lib/people';
import { ListPlaceholder } from './components/ListPlaceholder';
import { ConnectionsWorkspace } from './components/ConnectionsWorkspace';
import type { ConnectionFilters } from './hooks/use-connections';
import { AppLogo } from './components/AppLogo';
import { useAppearance } from './components/ThemeSelector';
import { AccountMenu } from './components/AccountMenu';
import { AccountSettings } from './components/AccountSettings';
const GroupsWorkspace = lazy(() =>
  import('./GroupsWorkspace').then((m) => ({ default: m.GroupsWorkspace })),
);
type View = AppSection | 'settings';
export function App() {
  useAppearance();
  const auth = useAuth();
  const user = auth.session?.user;
  const [view, setView] = useState<View>('people');
  const [visited, setVisited] = useState({ groups: false, connections: false });
  const [signIn, setSignIn] = useState(false);
  const [notice, setNotice] = useState(() =>
    new URL(location.href).searchParams.has('auth')
      ? 'Google sign-in could not be completed. Please try again.'
      : '',
  );
  const [area, setArea] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<SpecificInterest | 'All'>('All');
  const [interest, setInterest] = useState<Interest | 'All'>('All');
  const [attempt, setAttempt] = useState(0);
  const [people, setPeople] = useState<PeopleList>({ people: [], nextCursor: null });
  const [connectionFilters, setConnectionFilters] = useState<ConnectionFilters>({
    section: 'chats',
    q: '',
    interest: 'All',
  });
  const [loading, setLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyPerson, setBusyPerson] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    action: 'block' | 'remove';
    person: { id: string; displayName: string; connectionId?: string | null };
  } | null>(null);
  const main = useRef<HTMLElement>(null);
  const shouldFocus = useRef(false);
  const [error, setError] = useState('');
  const [chat, setChat] = useState<Person | null>(null);
  const adult = Boolean(user?.onboarded && user.age !== null && user.age >= 18);
  const eligible = adult && Boolean(user?.discoverable);
  const locality = area ?? user?.locality ?? '';
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has('auth')) {
      url.searchParams.delete('auth');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }, []);
  useEffect(() => {
    if (!eligible || view !== 'people') return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = window.setTimeout(() => {
      const task = getPeople(
        new URLSearchParams({
          ...(locality ? { locality, district: user?.district ?? '' } : {}),
          ...(search.trim() ? { q: search.trim() } : {}),
          ...(interest !== 'All' ? { interest } : {}),
          ...(topic !== 'All' ? { topic } : {}),
        }),
        controller.signal,
      ).then((value) => {
        if (!controller.signal.aborted) setPeople(value);
      });
      task
        .catch((e) => {
          if (!controller.signal.aborted)
            setError(e instanceof Error ? e.message : 'Could not load connections.');
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [adult, eligible, view, locality, user?.district, user?.id, search, interest, topic, attempt]);
  function navigate(next: View) {
    if (next === view && !chat) return;
    if (next === 'groups' || next === 'connections')
      setVisited((previous) => ({ ...previous, [next]: true }));
    setChat(null);
    setError('');
    setNotice('');
    shouldFocus.current = true;
    setView(next);
    window.scrollTo({ top: 0 });
  }
  function profile() {
    if (!user) setSignIn(true);
    else navigate('profile');
  }
  function openSection(next: AppSection) {
    if (next === 'profile') profile();
    else if (next === 'connections' && !user) setSignIn(true);
    else navigate(next);
  }
  function openChat(person: Person) {
    setVisited((previous) => ({ ...previous, connections: true }));
    setChat(person);
    setNotice('');
    setView('connections');
  }
  function clearAccountUi(message: string) {
    setChat(null);
    setPeople({ people: [], nextCursor: null });
    setConnectionFilters({ section: 'chats', q: '', interest: 'All' });
    setConfirmation(null);
    setArea(null);
    setVisited({ groups: false, connections: false });
    setError('');
    navigate('people');
    setSearch('');
    setTopic('All');
    setInterest('All');
    setNotice(message);
  }
  async function signOut() {
    await auth.signOut();
    clearAccountUi('You’re logged out.');
  }
  function accountDeleted() {
    auth.setSession((previous) => (previous ? { ...previous, user: null, csrfToken: null } : null));
    clearAccountUi('Your Aaspaas account has been deleted.');
  }
  async function act(
    action: 'request' | 'accept' | 'decline' | 'cancel' | 'remove' | 'block' | 'unblock',
    p: { id: string; connectionId?: string | null; displayName: string },
    confirmed = false,
  ) {
    if (!auth.session?.csrfToken || busy) return;
    if ((action === 'block' || action === 'remove') && !confirmed) {
      setConfirmation({ action, person: p });
      return;
    }
    const route: Record<typeof action, [string, string]> = {
      request: [`/people/${p.id}/request`, 'POST'],
      accept: [`/connections/${p.connectionId}/accept`, 'PUT'],
      decline: [`/connections/${p.connectionId}/decline`, 'POST'],
      cancel: [`/connections/${p.connectionId}/request`, 'DELETE'],
      remove: [`/connections/${p.connectionId}`, 'DELETE'],
      block: [`/people/${p.id}/block`, 'PUT'],
      unblock: [`/people/${p.id}/block`, 'DELETE'],
    };
    setBusy(true);
    setBusyPerson(p.id);
    setError('');
    try {
      const [path, method] = route[action];
      await connectionAction(path, method, auth.session.csrfToken);
      setNotice(
        action === 'request'
          ? 'Request sent. Chat opens when they accept.'
          : action === 'accept'
            ? 'You’re connected. You can say hello now.'
            : action === 'unblock'
              ? 'Unblocked. Your old connection has not been restored.'
              : action === 'decline'
                ? 'Request declined.'
                : action === 'cancel'
                  ? 'Request cancelled.'
                  : action === 'block'
                    ? 'Person blocked.'
                    : 'Connection removed.',
      );
      setAttempt((v) => v + 1);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
      return false;
    } finally {
      setBusy(false);
      setBusyPerson(null);
    }
  }
  async function loadMore() {
    if (!people.nextCursor || moreLoading) return;
    const snapshot = people;
    setMoreLoading(true);
    try {
      const data = await getPeople(
        new URLSearchParams({
          cursor: people.nextCursor,
          ...(locality ? { locality, district: user?.district ?? '' } : {}),
          ...(search.trim() ? { q: search.trim() } : {}),
          ...(interest !== 'All' ? { interest } : {}),
          ...(topic !== 'All' ? { topic } : {}),
        }),
      );
      setPeople((current) =>
        current === snapshot
          ? { people: [...current.people, ...data.people], nextCursor: data.nextCursor }
          : current,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load more.');
    } finally {
      setMoreLoading(false);
    }
  }
  useEffect(() => {
    if (!shouldFocus.current || view === 'groups') return;
    shouldFocus.current = false;
    [...(main.current?.querySelectorAll<HTMLElement>('h1,h2') ?? [])]
      .find((heading) => heading.getClientRects().length > 0)
      ?.focus({ preventScroll: true });
  }, [view]);
  const showProfile = user && ((!user.onboarded && view !== 'settings') || view === 'profile');
  const card = (p: Person, discover = false) => (
    <PersonCard
      key={p.id}
      person={p}
      busy={busy}
      pending={busyPerson === p.id}
      onAction={(a, p) => void act(a, p)}
      onChat={openChat}
      onConnections={discover ? () => navigate('connections') : undefined}
    />
  );
  return (
    <ReportProvider key={user?.id ?? 'guest'} csrfToken={auth.session?.csrfToken ?? null}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="preview-note">
        <span className="preview-badge">Development preview</span>
        <span>Local people. Shared purpose.</span>
      </div>
      <div className="app-shell people-shell">
        <header className="app-header">
          <a
            className="brand-link"
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('people');
            }}
            aria-label="Aaspaas home"
          >
            <AppLogo />
          </a>
          <AppNavigation
            active={showProfile || view === 'settings' ? 'profile' : view}
            onNavigate={openSection}
          />
          {user ? (
            <AccountMenu
              user={user}
              active={showProfile ? 'profile' : view === 'settings' ? 'settings' : null}
              onProfile={profile}
              onSettings={() => navigate('settings')}
              onLogOut={signOut}
            />
          ) : (
            <button
              className="secondary-button sign-in"
              onClick={() => setSignIn(true)}
              aria-label="Sign in"
            >
              Sign in
            </button>
          )}
        </header>
        <main tabIndex={-1} ref={main} id="main-content" className="view-content">
          {notice && (
            <div className="auth-notice" role="status">
              <span>{notice}</span>
              <button className="text-button" onClick={() => setNotice('')}>
                Dismiss
              </button>
            </div>
          )}
          {auth.error && (
            <div className="form-error" role="alert">
              {auth.error}{' '}
              <button className="text-button" onClick={() => void auth.reload()}>
                Retry sign in
              </button>
            </div>
          )}
          {visited.groups && (
            <div hidden={showProfile || view !== 'groups' || Boolean(chat)}>
              <Suspense
                fallback={
                  <div className="workspace-loading">
                    <ListPlaceholder label="Opening groups…" />
                  </div>
                }
              >
                <GroupsWorkspace
                  key={user?.id ?? 'guest'}
                  user={user ?? null}
                  csrfToken={auth.session?.csrfToken ?? null}
                  active={!showProfile && view === 'groups' && !chat}
                  onSignIn={() => setSignIn(true)}
                  onProfile={profile}
                />
              </Suspense>
            </div>
          )}
          {visited.connections && adult && user && (
            <div hidden={showProfile || view !== 'connections' || Boolean(chat)}>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <ConnectionsWorkspace
                key={user.id}
                active={!showProfile && view === 'connections' && !chat}
                filters={connectionFilters}
                onFilters={setConnectionFilters}
                refreshKey={attempt}
                busy={busy}
                busyPerson={busyPerson}
                onAction={act}
                onChat={openChat}
              />
            </div>
          )}
          {showProfile && auth.session?.csrfToken ? (
            <ProfileOnboarding
              key={user.id}
              user={user}
              csrfToken={auth.session.csrfToken}
              onSaved={(session) => {
                auth.setSession(session);
                setPeople({ people: [], nextCursor: null });
                setLoading(true);
                setTopic('All');
                setInterest('All');
                setSearch('');
                setArea(null);
                setView('people');
                setAttempt((v) => v + 1);
                setNotice('Profile saved.');
              }}
              onSignOut={signOut}
              onBack={() => navigate('people')}
            />
          ) : view === 'settings' && user ? (
            <AccountSettings
              onDeleted={accountDeleted}
              csrfToken={auth.session?.csrfToken ?? null}
              user={user}
              onProfile={profile}
              onBack={() => navigate('people')}
            />
          ) : view === 'groups' ? null : chat && auth.session?.csrfToken ? (
            <DirectChat
              key={chat.connectionId}
              person={chat}
              csrfToken={auth.session.csrfToken}
              onBack={() => {
                setChat(null);
                setAttempt((v) => v + 1);
              }}
              onRevoked={(message) => {
                setChat(null);
                setNotice(message);
                setAttempt((v) => v + 1);
              }}
            />
          ) : (
            <>
              {view === 'people' && (
                <section className={`people-hero ${user ? 'is-compact' : ''}`}>
                  <span className="eyebrow">
                    <MapPin size={14} />A little closer to your people
                  </span>
                  <h1 tabIndex={-1}>
                    Find your kind of people.
                    <br />
                    <em>Right here, nearby.</em>
                  </h1>
                  <p>
                    A study partner. A gym buddy. Someone to learn with.
                    <br className="desktop-break" /> Find people around you who want to do the same
                    things.
                  </p>
                  {!user && (
                    <button
                      className="primary-button"
                      disabled={auth.loading}
                      onClick={() => setSignIn(true)}
                    >
                      Find your people <ArrowRight size={16} />
                    </button>
                  )}
                  <div className="purpose-notes" aria-label="Ways to connect">
                    <span>
                      <BookOpen size={16} />
                      Study together
                    </span>
                    <span>
                      <Dumbbell size={16} />
                      Gym & fitness
                    </span>
                    <span>
                      <Users size={16} />
                      Sports & hobbies
                    </span>
                  </div>
                </section>
              )}
              {auth.loading ? (
                <p className="group-loading" role="status">
                  Loading your account…
                </p>
              ) : !user ? (
                <section className="people-intro">
                  <h2>Start with something in common.</h2>
                  <div>
                    <article>
                      <span>01</span>
                      <h3>Say what brings you here</h3>
                      <p>Your town or village and a few interests are a good start.</p>
                    </article>
                    <article>
                      <span>02</span>
                      <h3>Find a familiar interest</h3>
                      <p>Adults can opt in to discover people with shared interests nearby.</p>
                    </article>
                    <article>
                      <span>03</span>
                      <h3>Connect, then say hello</h3>
                      <p>Send a request. Once accepted, your private conversation opens.</p>
                    </article>
                  </div>
                  <button className="text-button" onClick={() => navigate('groups')}>
                    Explore local groups <ArrowRight size={15} />
                  </button>
                </section>
              ) : !adult ? (
                <section className="empty-state">
                  <Users size={28} />
                  <h2>There’s a place for you here.</h2>
                  <p>
                    People discovery and private connections start at 18. Groups are open to you;
                    add a date of birth in your profile if you’re 18+.
                  </p>
                  <div className="inline-actions">
                    <button className="primary-button" onClick={() => navigate('groups')}>
                      Explore groups
                    </button>
                    <button className="secondary-button" onClick={profile}>
                      Edit profile
                    </button>
                  </div>
                </section>
              ) : view === 'connections' ? null : !eligible ? (
                <section className="empty-state">
                  <Compass size={28} />
                  <h2>Ready to meet your kind of people?</h2>
                  <p>
                    People discovery is off. Choose a purpose and turn it on in your profile to find
                    other adults with shared interests.
                  </p>
                  <button className="primary-button" onClick={profile}>
                    Set up people discovery
                  </button>
                  <button className="text-button" onClick={() => navigate('groups')}>
                    Explore groups
                  </button>
                </section>
              ) : (
                <section aria-labelledby="people-title">
                  <div className="section-heading">
                    <div>
                      <h2 id="people-title" tabIndex={-1}>
                        People with something in common
                      </h2>
                      <p>Specific matches first. Your preferences work both ways.</p>
                    </div>
                    <button className="text-button" onClick={() => setAttempt((v) => v + 1)}>
                      Refresh
                    </button>
                  </div>
                  <div className="people-filters">
                    <label>
                      <span>
                        <MapPin size={14} />
                        Area
                      </span>
                      <select
                        aria-label="People area"
                        value={locality}
                        onChange={(e) => setArea(e.target.value)}
                      >
                        <option value={user.locality ?? ''}>
                          {user.locality} · {user.district}
                        </option>
                        <option value="">All areas</option>
                      </select>
                    </label>
                    <label className="specific-filter">
                      <span>Specific interest</span>
                      <select
                        aria-label="Specific interest"
                        value={topic}
                        onChange={(event) =>
                          setTopic(event.target.value as SpecificInterest | 'All')
                        }
                      >
                        <option value="All">All specific interests</option>
                        {interestSchema.options
                          .filter((category) => interest === 'All' || category === interest)
                          .map((category) => (
                            <optgroup
                              key={category}
                              label={category === 'Study' ? 'Study & exams' : category}
                            >
                              {specificInterestCatalog
                                .filter((item) => item.category === category)
                                .map((item) => (
                                  <option key={item.id} value={item.id}>
                                    {item.label}
                                  </option>
                                ))}
                            </optgroup>
                          ))}
                      </select>
                    </label>
                    <label className="people-search">
                      <span>
                        <Search size={14} />
                        Search people or purpose
                      </span>
                      <input
                        type="search"
                        enterKeyHint="search"
                        autoComplete="off"
                        maxLength={100}
                        value={search}
                        placeholder="e.g. SSC practice, running…"
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </label>
                  </div>
                  <div
                    className="interest-filters"
                    role="group"
                    aria-label="Filter people by interest"
                  >
                    {(['All', ...interestSchema.options] as const).map((i) => (
                      <button
                        key={i}
                        aria-pressed={interest === i}
                        className={interest === i ? 'is-active' : ''}
                        onClick={() => {
                          if (i !== interest) {
                            setInterest(i);
                            setTopic('All');
                          }
                        }}
                      >
                        {i === 'All' ? 'Shared interests' : i === 'Study' ? 'Study & exams' : i}
                      </button>
                    ))}
                  </div>
                  {(search || interest !== 'All' || topic !== 'All') && (
                    <button
                      className="text-button reset-filters"
                      onClick={() => {
                        setSearch('');
                        setInterest('All');
                        setTopic('All');
                      }}
                    >
                      Clear search & filters
                    </button>
                  )}
                  {error ? (
                    <div className="form-error" role="alert">
                      {error}{' '}
                      <button className="text-button" onClick={() => setAttempt((v) => v + 1)}>
                        Retry
                      </button>
                    </div>
                  ) : loading ? (
                    <ListPlaceholder label="Finding people with shared interests…" />
                  ) : people.people.length ? (
                    <>
                      <div className="people-grid">{people.people.map((p) => card(p, true))}</div>
                      {people.nextCursor && (
                        <div className="load-more">
                          <button
                            className="secondary-button"
                            disabled={moreLoading}
                            onClick={() => void loadMore()}
                          >
                            {moreLoading ? 'Loading…' : 'Load more people'}
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="empty-state">
                      <Users size={28} />
                      <h3>No matching people yet</h3>
                      <p>
                        As more people nearby opt in, you’ll find them here. Try all areas or
                        explore a local group meanwhile.
                      </p>
                      <button className="secondary-button" onClick={() => navigate('groups')}>
                        Explore groups
                      </button>
                    </div>
                  )}
                  <p className="feature-note people-privacy">
                    You’re visible to other opted-in adults. Manage visibility and preferences in
                    your profile.
                  </p>
                </section>
              )}
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>Aaspaas · Local people. Shared purpose.</span>
          <button className="text-button" onClick={() => navigate('groups')}>
            Explore groups
          </button>
        </footer>
        <AppNavigation
          mobile
          active={showProfile || view === 'settings' ? 'profile' : view}
          onNavigate={openSection}
        />
      </div>
      {confirmation && (
        <ConfirmConnectionDialog
          action={confirmation.action}
          name={confirmation.person.displayName}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => {
            const { action, person } = confirmation;
            setConfirmation(null);
            void act(action, person, true);
          }}
        />
      )}
      {signIn && (
        <SignInDialog
          configured={auth.session?.googleConfigured ?? false}
          loading={auth.loading}
          error={auth.error}
          onRetry={() => void auth.reload()}
          onClose={() => setSignIn(false)}
        />
      )}
    </ReportProvider>
  );
}
