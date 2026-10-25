import { CreateGroupDialog } from './components/CreateGroupDialog';
import { LiveGroupDetail } from './components/LiveGroupDetail';
import { CommunityCard } from './components/CommunityCard';
import { ExampleGroupPreview as GroupPreview } from './components/ExampleGroupPreview';
import { useGroups } from './hooks/use-groups';
import { SignInDialog } from './components/SignInDialog';
import { ProfileOnboarding } from './components/ProfileOnboarding';
import { useAuth } from './hooks/use-auth';
import { useEffect, useRef, useState } from 'react';
import { interestSchema, type Interest, type CommunityGroup } from '@aaspaas/contracts';
import {
  ArrowUpRight,
  Compass,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  Users,
} from 'lucide-react';
import logo from './assets/aaspaas-wordmark.webp';
import { exampleGroups, type ExampleGroup } from './data/example-groups';
import { getApiHealth } from './lib/api';

export function GroupsWorkspace({ onPeople }: { onPeople: () => void }) {
  const auth = useAuth();
  const [showSignIn, setShowSignIn] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState(() => {
    const status = new URL(window.location.href).searchParams.get('auth');
    return status === 'failed'
      ? 'Google sign-in was cancelled or could not be completed. Please try again.'
      : status === 'unavailable'
        ? 'Google sign-in is being set up. Please check back soon.'
        : '';
  });
  const user = auth.session?.user;
  const showProfile = Boolean(user && (!user.onboarded || profileOpen));
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('auth')) {
      url.searchParams.delete('auth');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }, []);
  const [area, setArea] = useState('Dhampur');
  const [interest, setInterest] = useState<Interest | 'All'>('All');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'nearby' | 'mine'>('nearby');
  const [showExamples, setShowExamples] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedLive, setSelectedLive] = useState<CommunityGroup | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<ExampleGroup | null>(null);
  const district =
    area === user?.locality
      ? (user.district ?? undefined)
      : (
          {
            Dhampur: 'Bijnor',
            Sherkot: 'Bijnor',
            Bijnor: 'Bijnor',
            Meerut: 'Meerut',
            Moradabad: 'Moradabad',
          } as Record<string, string>
        )[area];
  const live = useGroups(
    {
      mine: view === 'mine',
      locality: view === 'nearby' ? area : undefined,
      district: view === 'nearby' ? district : undefined,
      interest: interest === 'All' ? undefined : interest,
      q: search,
    },
    user?.id,
  );
  const [health, setHealth] = useState<'checking' | 'connected' | 'offline'>('checking');
  const [healthAttempt, setHealthAttempt] = useState(0);
  const lastGroupButton = useRef<HTMLButtonElement | null>(null);
  const initializedAccount = useRef<string | null>(null);
  useEffect(() => {
    if (user?.onboarded && initializedAccount.current !== user.id) {
      setArea(user.locality ?? 'Dhampur');
      setInterest(user.interests[0] ?? 'All');
      initializedAccount.current = user.id;
    } else if (!user) initializedAccount.current = null;
  }, [user]);
  useEffect(() => {
    const controller = new AbortController();
    getApiHealth(controller.signal)
      .then(() => setHealth('connected'))
      .catch(() => {
        if (!controller.signal.aborted) setHealth('offline');
      });
    return () => controller.abort();
  }, [healthAttempt]);
  const groups = exampleGroups.filter(
    (group) =>
      (!area || group.areas.includes(area)) &&
      (interest === 'All' || group.interest === interest) &&
      `${group.name} ${group.description} ${group.interest}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase().trim()),
  );
  useEffect(() => {
    if (!showProfile && !selectedLive && !selectedGroup)
      document.getElementById('discovery-title')?.focus({ preventScroll: true });
  }, [view, showProfile, selectedLive, selectedGroup]);
  function closeGroup() {
    setSelectedLive(null);
    setProfileOpen(false);
    setSelectedGroup(null);
    requestAnimationFrame(() => {
      if (lastGroupButton.current) document.getElementById(lastGroupButton.current.id)?.focus();
    });
  }
  function showGroup(group: ExampleGroup, button: HTMLButtonElement) {
    lastGroupButton.current = button;
    setSelectedGroup(group);
    window.scrollTo({ top: 0 });
  }
  function explore() {
    closeGroup();
    setView('nearby');
  }
  function openMine() {
    if (!user) {
      setShowSignIn(true);
      return;
    }
    closeGroup();
    setInterest('All');
    setSearch('');
    setView('mine');
  }
  function openCreate() {
    if (!user) {
      setShowSignIn(true);
      return;
    }
    if (!user.onboarded) {
      setProfileOpen(true);
      return;
    }
    setCreateOpen(true);
  }
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="preview-note">
        <span className="preview-badge">Development preview</span>
        <span>Example communities are labelled. Group messaging is coming next.</span>
      </div>
      <div className="app-shell">
        <header className="app-header">
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              onPeople();
            }}
            className="brand-link"
            aria-label="Aaspaas home"
          >
            <img src={logo} width="160" height="54" alt="Aaspaas" />
          </a>
          <nav aria-label="Main navigation" className="main-nav">
            <button
              onClick={explore}
              aria-current={
                !selectedGroup && !selectedLive && !showProfile && view === 'nearby'
                  ? 'page'
                  : undefined
              }
            >
              Explore
            </button>
            <button
              onClick={openMine}
              aria-current={
                view === 'mine' && !selectedLive && !selectedGroup && !showProfile
                  ? 'page'
                  : undefined
              }
            >
              My groups
            </button>
            <button onClick={onPeople}>People</button>
          </nav>
          {user ? (
            <button
              className="profile-button"
              aria-label="My profile"
              onClick={() => {
                setProfileOpen(true);
                setSelectedGroup(null);
                setSelectedLive(null);
              }}
            >
              <span className="profile-avatar" aria-hidden="true">
                {user.displayName.charAt(0).toUpperCase()}
              </span>
              <span>{user.displayName.split(' ')[0]}</span>
            </button>
          ) : (
            <button className="secondary-button sign-in" onClick={() => setShowSignIn(true)}>
              Sign in <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          )}
        </header>
        <main
          tabIndex={-1}
          id="main-content"
          className="view-content"
          key={showProfile ? 'profile' : (selectedLive?.id ?? selectedGroup?.id ?? view)}
        >
          {authNotice && (
            <div className="auth-notice" role="alert">
              <span>{authNotice}</span>
              <button
                className="text-button"
                onClick={() => {
                  setAuthNotice('');
                  setShowSignIn(true);
                }}
              >
                Try sign in
              </button>
              <button
                className="text-button"
                aria-label="Dismiss sign-in notice"
                onClick={() => setAuthNotice('')}
              >
                Dismiss
              </button>
            </div>
          )}
          {showProfile && user && auth.session?.csrfToken ? (
            <ProfileOnboarding
              key={user.id}
              user={user}
              csrfToken={auth.session.csrfToken}
              onSaved={(session) => {
                auth.setSession(session);
                setProfileOpen(false);
                setSelectedLive(null);
                setView('nearby');
                setSelectedGroup(null);
                if (session.user?.locality) setArea(session.user.locality);
                setInterest(session.user?.interests[0] ?? 'All');
              }}
              onSignOut={async () => {
                await auth.signOut();
                setSelectedLive(null);
                setView('nearby');
                setProfileOpen(false);
              }}
              onBack={() => setProfileOpen(false)}
            />
          ) : selectedLive ? (
            <LiveGroupDetail
              group={selectedLive}
              csrfToken={auth.session?.csrfToken ?? null}
              onSignIn={() => setShowSignIn(true)}
              onClose={() => {
                setSelectedLive(null);
                requestAnimationFrame(() => document.getElementById('groups-title')?.focus());
              }}
              onUpdated={(group) => {
                setSelectedLive(group);
                live.reload();
              }}
            />
          ) : selectedGroup ? (
            <GroupPreview key={selectedGroup.id} group={selectedGroup} onClose={closeGroup} />
          ) : (
            <>
              {view === 'nearby' && (
                <div className="area-row">
                  <label className="area-picker">
                    <MapPin size={17} aria-hidden="true" />
                    <span className="sr-only">Choose your area</span>
                    <select value={area} onChange={(event) => setArea(event.target.value)}>
                      <option value="">All areas</option>
                      {Array.from(
                        new Set([
                          ...(area ? [area] : []),
                          ...(user?.locality ? [user.locality] : []),
                          'Dhampur',
                          'Sherkot',
                          'Bijnor',
                          'Meerut',
                          'Moradabad',
                        ]),
                      ).map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                  <span className="area-note">A town, a village, a shared interest.</span>
                </div>
              )}
              <section className="discovery-heading" aria-labelledby="discovery-title">
                <div>
                  <span className="eyebrow">Good company starts nearby</span>
                  <h1 id="discovery-title" tabIndex={-1}>
                    {view === 'mine' ? 'Your groups. Your people.' : 'Find your people nearby.'}
                  </h1>
                  <p>Study, play and grow together.</p>
                </div>
                <label className="search-field">
                  <Search size={19} aria-hidden="true" />
                  <span className="sr-only">Search groups or interests</span>
                  <input
                    type="search"
                    maxLength={100}
                    enterKeyHint="search"
                    placeholder="Search groups or interests"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
              </section>
              <div className="interest-filters" aria-label="Filter by interest">
                {(['All', ...interestSchema.options] as const).map((item) => (
                  <button
                    key={item}
                    aria-pressed={interest === item}
                    onClick={() => setInterest(item)}
                  >
                    {item === 'All' ? 'All groups' : item === 'Study' ? 'Study & exams' : item}
                  </button>
                ))}
              </div>
              <section id="groups" aria-labelledby="groups-title">
                <div className="section-heading">
                  <div>
                    <h2 id="groups-title" tabIndex={-1}>
                      {view === 'mine' ? 'My groups' : 'Groups near you'}
                    </h2>
                    <p>
                      {view === 'mine'
                        ? 'Your communities, all in one place.'
                        : 'A shared interest. A familiar place. A fresh start.'}
                    </p>
                  </div>
                  <button className="secondary-button" onClick={openCreate}>
                    <Plus size={15} aria-hidden="true" />
                    New group
                  </button>
                </div>
                {live.error && (
                  <div className="auth-notice" role="alert">
                    <span>{live.error}</span>
                    <button className="text-button" onClick={live.reload}>
                      Retry groups
                    </button>
                  </div>
                )}
                {live.loading ? (
                  <p className="group-loading" role="status">
                    Finding your communities…
                  </p>
                ) : live.groups.length ? (
                  <>
                    <div className="group-grid">
                      {live.groups.map((group) => (
                        <CommunityCard
                          key={group.id}
                          group={group}
                          onOpen={() => {
                            setSelectedLive(group);
                            window.scrollTo({ top: 0 });
                          }}
                        />
                      ))}
                    </div>
                    {live.nextCursor && (
                      <div className="load-more">
                        <button
                          className="secondary-button"
                          onClick={() => void live.loadMore()}
                          disabled={live.moreLoading}
                        >
                          {live.moreLoading ? 'Loading…' : 'Load more groups'}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  !live.error && (
                    <div className="empty-state">
                      <Users size={28} aria-hidden="true" />
                      <h3>
                        {search || interest !== 'All'
                          ? 'No matching groups'
                          : view === 'mine'
                            ? 'No groups joined yet'
                            : 'No groups here yet'}
                      </h3>
                      <p>
                        {view === 'mine'
                          ? 'Find a community in Explore, or start one of your own.'
                          : 'Start a little community for people who share your interests.'}
                      </p>
                      <button
                        className="secondary-button"
                        onClick={view === 'mine' ? explore : openCreate}
                      >
                        {view === 'mine' ? 'Explore groups' : 'Start the first group'}
                      </button>
                    </div>
                  )
                )}
              </section>
              {view === 'nearby' && (
                <section className="example-section">
                  <button
                    className="text-button"
                    aria-expanded={showExamples}
                    onClick={() => setShowExamples((value) => !value)}
                  >
                    {showExamples ? 'Hide example communities' : 'See example communities'}
                  </button>
                  {showExamples && (
                    <>
                      <h2>Illustrative examples</h2>
                      <p className="feature-note">
                        These are sample communities, not real groups or members.
                      </p>
                      <div className="group-grid">
                        {groups.map((group) => (
                          <CommunityCard
                            key={group.id}
                            sample
                            group={{ ...group, locality: group.areas.join(' & ') }}
                            onOpen={(button) => showGroup(group, button)}
                          />
                        ))}
                      </div>
                      {!groups.length && (
                        <p className="feature-note">
                          Try Dhampur or Sherkot to see example communities.
                        </p>
                      )}
                    </>
                  )}
                </section>
              )}
              <section className="create-strip">
                <span className="create-icon">
                  <Users size={23} aria-hidden="true" />
                </span>
                <div>
                  <h2>Something missing? Start a little community.</h2>
                  <p>Your idea could be someone else’s reason to join in.</p>
                </div>
                <button className="secondary-button" onClick={openCreate}>
                  Create a group <Plus size={16} aria-hidden="true" />
                </button>
              </section>
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>Aaspaas · Local people. Shared purpose.</span>
          <div className="api-status" role="status">
            <span className={`status-dot status-${health}`} aria-hidden="true" />
            <span>
              {health === 'connected'
                ? 'API connected'
                : health === 'checking'
                  ? 'Checking API…'
                  : 'API not connected'}
            </span>
            <button
              aria-label="Retry API connection"
              title="Retry API connection"
              onClick={() => {
                setHealth('checking');
                setHealthAttempt((value) => value + 1);
              }}
            >
              <RefreshCw size={13} aria-hidden="true" />
            </button>
          </div>
        </footer>
        {!selectedGroup && !selectedLive && !showProfile && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <button
              onClick={explore}
              aria-current={
                !selectedGroup && !selectedLive && !showProfile && view === 'nearby'
                  ? 'page'
                  : undefined
              }
            >
              <Compass size={21} />
              Explore
            </button>
            <button
              onClick={openMine}
              aria-current={
                view === 'mine' && !selectedLive && !selectedGroup && !showProfile
                  ? 'page'
                  : undefined
              }
            >
              <Users size={21} />
              My groups
            </button>
            <button onClick={onPeople}>
              <MessageCircle size={21} />
              People
            </button>
            <button onClick={() => (user ? setProfileOpen(true) : setShowSignIn(true))}>
              <UserRound size={21} />
              Profile
            </button>
          </nav>
        )}
      </div>
      {createOpen && user?.onboarded && auth.session?.csrfToken && (
        <CreateGroupDialog
          user={user}
          csrfToken={auth.session.csrfToken}
          onClose={() => setCreateOpen(false)}
          onCreated={(group) => {
            setCreateOpen(false);
            setSelectedLive(group);
            setSelectedGroup(null);
            setView('nearby');
            setArea(group.locality);
            setInterest('All');
            setSearch('');
            live.reload();
          }}
        />
      )}
      {showSignIn && (
        <SignInDialog
          configured={auth.session?.googleConfigured ?? false}
          loading={auth.loading}
          error={auth.error}
          onRetry={() => void auth.reload()}
          onClose={() => setShowSignIn(false)}
        />
      )}
    </>
  );
}
