import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Dumbbell,
  MapPin,
  Search,
  Users,
  UserRound,
  MessageCircle,
  Compass,
} from 'lucide-react';
import {
  interestSchema,
  type Interest,
  type Person,
  type PeopleList,
  type ConnectionsList,
} from '@aaspaas/contracts';
import { useAuth } from './hooks/use-auth';
import { SignInDialog } from './components/SignInDialog';
import { ProfileOnboarding } from './components/ProfileOnboarding';
import { ConfirmConnectionDialog } from './components/ConfirmConnectionDialog';
import { PersonCard } from './components/PersonCard';
import { DirectChat } from './components/DirectChat';
import { getPeople, getConnections, getBlocked, connectionAction } from './lib/people';
import logo from './assets/aaspaas-wordmark.webp';
const GroupsWorkspace = lazy(() =>
  import('./GroupsWorkspace').then((m) => ({ default: m.GroupsWorkspace })),
);
type View = 'people' | 'connections' | 'groups' | 'profile';
const emptyConnections: ConnectionsList = { incoming: [], outgoing: [], connected: [] };
export function App() {
  const auth = useAuth();
  const user = auth.session?.user;
  const [view, setView] = useState<View>('people');
  const [signIn, setSignIn] = useState(false);
  const [notice, setNotice] = useState(() =>
    new URL(location.href).searchParams.has('auth')
      ? 'Google sign-in could not be completed. Please try again.'
      : '',
  );
  const [area, setArea] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [interest, setInterest] = useState<Interest | 'All'>('All');
  const [attempt, setAttempt] = useState(0);
  const [people, setPeople] = useState<PeopleList>({ people: [], nextCursor: null });
  const [connections, setConnections] = useState<ConnectionsList>(emptyConnections);
  const [blocked, setBlocked] = useState<{ id: string; displayName: string }[]>([]);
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
    if (!adult || (view !== 'connections' && (view !== 'people' || !eligible))) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      const task =
        view === 'people'
          ? getPeople(
              new URLSearchParams({
                ...(locality ? { locality, district: user?.district ?? '' } : {}),
                ...(search.trim() ? { q: search.trim() } : {}),
                ...(interest !== 'All' ? { interest } : {}),
              }),
              controller.signal,
            ).then(setPeople)
          : Promise.all([getConnections(controller.signal), getBlocked(controller.signal)]).then(
              ([c, b]) => {
                setConnections(c);
                setBlocked(b);
              },
            );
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
  }, [adult, eligible, view, locality, user?.district, user?.id, search, interest, attempt]);
  // Refresh request state while this page is visible; no paid realtime service needed.
  useEffect(() => {
    if (view !== 'connections' || !adult || chat) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setAttempt((v) => v + 1);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [view, adult, chat]);
  function navigate(next: View) {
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
              : 'Updated.',
      );
      setAttempt((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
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
    main.current?.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
  }, [view]);
  const showProfile = user && (!user.onboarded || view === 'profile');
  const card = (p: Person, discover = false) => (
    <PersonCard
      key={p.id}
      person={p}
      busy={busy}
      pending={busyPerson === p.id}
      onAction={(a, p) => void act(a, p)}
      onChat={(p) => {
        setChat(p);
        setNotice('');
      }}
      onConnections={discover ? () => navigate('connections') : undefined}
    />
  );
  if (view === 'groups')
    return (
      <Suspense fallback={<p className="group-loading">Opening groups…</p>}>
        <GroupsWorkspace
          onPeople={() => {
            navigate('people');
            void auth.reload();
          }}
        />
      </Suspense>
    );
  return (
    <>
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
            <img src={logo} width="160" height="54" alt="Aaspaas" />
          </a>
          <nav className="main-nav" aria-label="Main navigation">
            <button
              onClick={() => navigate('people')}
              aria-current={view === 'people' && !showProfile ? 'page' : undefined}
            >
              People nearby
            </button>
            <button
              onClick={() => (user ? navigate('connections') : setSignIn(true))}
              aria-current={view === 'connections' ? 'page' : undefined}
            >
              Connections
            </button>
            <button onClick={() => navigate('groups')}>Groups</button>
          </nav>
          <button
            className={user ? 'profile-button' : 'secondary-button sign-in'}
            onClick={profile}
            aria-label={user ? 'My profile' : 'Sign in'}
          >
            {user ? (
              <>
                <span className="profile-avatar">{user.displayName.slice(0, 1)}</span>
                <span>{user.displayName.split(' ')[0]}</span>
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </header>
        <main tabIndex={-1} ref={main} id="main-content" className="view-content" key={view}>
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
          {showProfile && auth.session?.csrfToken ? (
            <ProfileOnboarding
              key={user.id}
              user={user}
              csrfToken={auth.session.csrfToken}
              onSaved={(session) => {
                auth.setSession(session);
                setView('people');
                setAttempt((v) => v + 1);
                setNotice('Profile saved.');
              }}
              onSignOut={async () => {
                await auth.signOut();
                setChat(null);
                setPeople({ people: [], nextCursor: null });
                setConnections(emptyConnections);
                navigate('people');
              }}
              onBack={() => navigate('people')}
            />
          ) : chat && auth.session?.csrfToken ? (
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
              ) : view === 'connections' ? (
                <section aria-labelledby="connections-title">
                  <div className="section-heading">
                    <div>
                      <h2 id="connections-title" tabIndex={-1}>
                        Your connections
                      </h2>
                      <p>A shared purpose. A conversation worth starting.</p>
                    </div>
                    <button className="text-button" onClick={() => setAttempt((v) => v + 1)}>
                      Refresh
                    </button>
                  </div>
                  {error && (
                    <p className="form-error" role="alert">
                      {error}
                    </p>
                  )}
                  {loading && (
                    <p role="status" className="field-hint">
                      Refreshing connections…
                    </p>
                  )}
                  {(['incoming', 'connected', 'outgoing'] as const).map((section) => (
                    <section className="connection-section" key={section}>
                      <h3>
                        {section === 'incoming'
                          ? 'Requests for you'
                          : section === 'connected'
                            ? 'Connected · Chat is open'
                            : 'Requests you sent'}{' '}
                        <span>{connections[section].length}</span>
                      </h3>
                      {connections[section].length ? (
                        <div className="people-grid">
                          {connections[section].map((p) => card(p))}
                        </div>
                      ) : (
                        <p className="field-hint">
                          {section === 'incoming'
                            ? 'New requests will appear here.'
                            : section === 'connected'
                              ? 'Your accepted connections will appear here.'
                              : 'No pending requests.'}
                        </p>
                      )}
                    </section>
                  ))}
                  <details className="blocked-list">
                    <summary>Blocked people ({blocked.length})</summary>
                    {blocked.length ? (
                      blocked.map((p) => (
                        <div key={p.id}>
                          <span>{p.displayName}</span>
                          <button
                            className="text-button"
                            disabled={busy}
                            onClick={() => void act('unblock', p)}
                          >
                            Unblock
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="field-hint">You haven’t blocked anyone.</p>
                    )}
                  </details>
                </section>
              ) : !eligible ? (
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
                      <p>Shared interests first. Your preferences work both ways.</p>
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
                        onClick={() => setInterest(i)}
                      >
                        {i === 'All' ? 'Shared interests' : i === 'Study' ? 'Study & exams' : i}
                      </button>
                    ))}
                  </div>
                  {(search || interest !== 'All') && (
                    <button
                      className="text-button reset-filters"
                      onClick={() => {
                        setSearch('');
                        setInterest('All');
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
                    <p className="group-loading" role="status">
                      Finding people with shared interests…
                    </p>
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
        {!showProfile && !chat && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <button
              aria-current={view === 'people' ? 'page' : undefined}
              onClick={() => navigate('people')}
            >
              <Compass size={21} />
              People
            </button>
            <button
              aria-current={view === 'connections' ? 'page' : undefined}
              onClick={() => (user ? navigate('connections') : setSignIn(true))}
            >
              <MessageCircle size={21} />
              Connections
            </button>
            <button onClick={() => navigate('groups')}>
              <Users size={21} />
              Groups
            </button>
            <button onClick={profile}>
              <UserRound size={21} />
              Profile
            </button>
          </nav>
        )}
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
    </>
  );
}
