import { SignInDialog } from './components/SignInDialog';
import { ProfileOnboarding } from './components/ProfileOnboarding';
import { useAuth } from './hooks/use-auth';
import { useEffect, useRef, useState } from 'react';
import { interestSchema, type Interest } from '@aaspaas/contracts';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Compass,
  Dumbbell,
  MapPin,
  MessageCircle,
  MessagesSquare,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sprout,
  Trophy,
  UserRound,
  Users,
} from 'lucide-react';
import logo from './assets/aaspaas-wordmark.webp';
import studyPhoto from './assets/communities/study.webp';
import cricketPhoto from './assets/communities/cricket.webp';
import fitnessPhoto from './assets/communities/fitness.webp';
import { exampleGroups, type ExampleGroup } from './data/example-groups';
import { getApiHealth } from './lib/api';

const interestIcons = {
  Study: BookOpen,
  Fitness: Dumbbell,
  Sports: Trophy,
  Learning: MessagesSquare,
  Hobbies: Sprout,
};
const groupPhotos: Record<string, string> = {
  study: studyPhoto,
  cricket: cricketPhoto,
  fitness: fitnessPhoto,
};

function GroupImage({ group }: { group: ExampleGroup }) {
  const Icon = interestIcons[group.interest];
  return (
    <div className={`group-image image-${group.id}`}>
      {groupPhotos[group.id] ? (
        <img src={groupPhotos[group.id]} alt="" loading="lazy" />
      ) : (
        <Icon size={30} strokeWidth={1.5} aria-hidden="true" />
      )}
    </div>
  );
}

function GroupPreview({ group, onClose }: { group: ExampleGroup; onClose: () => void }) {
  const [tab, setTab] = useState<'Chat' | 'About' | 'Plans'>('Chat');
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  const isStudy = group.interest === 'Study';
  const plan = isStudy ? 'Reasoning practice' : `${group.interest} catch-up`;
  const messages: [string, string, string, string][] = isStudy
    ? [
        ['Rahul', 'R', '9:10 AM', 'Anyone practising reasoning today?'],
        ['Neha', 'N', '9:12 AM', 'Yes! Let’s solve last year’s SSC paper.'],
        ['You', 'Y', '9:14 AM', 'I’m in. Shall we start at 7 pm?'],
        ['Rahul', 'R', '9:15 AM', 'Perfect. I’ll share the questions here.'],
      ]
    : [
        ['Rahul', 'R', '9:10 AM', 'Good to find people nearby with the same interest!'],
        ['Neha', 'N', '9:12 AM', 'Shall we plan something together this week?'],
        ['You', 'Y', '9:14 AM', 'I’m in. Let’s find a time that works.'],
      ];
  return (
    <section className="conversation" aria-labelledby="conversation-title">
      <header className="conversation-header">
        <button className="icon-button" onClick={onClose} aria-label="Back to groups">
          <ArrowLeft size={21} />
        </button>
        <GroupImage group={group} />
        <div>
          <h1 id="conversation-title" ref={title} tabIndex={-1}>
            {group.name}
          </h1>
          <p>
            {group.members} example members · {group.areas[0]}
          </p>
        </div>
      </header>
      <div className="preview-banner">
        <span className="preview-badge">Sample group</span> This conversation and plan are examples.
        Joining and messaging are coming next.
      </div>
      <div className="group-tabs" role="tablist" aria-label="Group sections">
        {(['Chat', 'About', 'Plans'] as const).map((item) => (
          <button
            key={item}
            role="tab"
            id={`tab-${item}`}
            aria-selected={tab === item}
            aria-controls="group-panel"
            tabIndex={tab === item ? 0 : -1}
            onClick={() => setTab(item)}
            onKeyDown={(event) => {
              const items = ['Chat', 'About', 'Plans'] as const;
              if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const index =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? 2
                    : (items.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
              setTab(items[index] ?? 'Chat');
              document.getElementById(`tab-${items[index]}`)?.focus();
            }}
          >
            {item}
          </button>
        ))}
      </div>
      <div id="group-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="group-panel">
        {tab === 'Chat' && (
          <>
            <div className="pinned-note">
              <Pin size={16} aria-hidden="true" />
              <span>
                {isStudy
                  ? 'Today’s topic: Reasoning practice'
                  : 'A little introduction goes a long way.'}
              </span>
            </div>
            <div className="date-divider">
              <span>Example conversation</span>
            </div>
            <div className="messages">
              {messages.map(([name, initial, time, text], index) => (
                <div key={index} className={`message ${name === 'You' ? 'message-own' : ''}`}>
                  {name !== 'You' && (
                    <span className={`avatar avatar-${initial.toLowerCase()}`} aria-hidden="true">
                      {initial}
                    </span>
                  )}
                  <div className="message-body">
                    <div className="message-meta">
                      <strong>{name}</strong>
                      <span>{time}</span>
                    </div>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="plan-card">
              <CalendarDays size={24} aria-hidden="true" />
              <div>
                <h3>{plan}</h3>
                <p>Example plan · 7:00 PM</p>
                <span>
                  <Users size={13} aria-hidden="true" /> 8 example attendees
                </span>
              </div>
              <button className="secondary-button" onClick={() => setTab('Plans')}>
                View plan
              </button>
            </div>
          </>
        )}
        {tab === 'About' && (
          <div className="about-group">
            <span className="eyebrow">Something in common</span>
            <h2>{group.note}</h2>
            <p>{group.description}</p>
            <dl>
              <div>
                <dt>Area</dt>
                <dd>{group.areas.join(' & ')}</dd>
              </div>
              <div>
                <dt>Interest</dt>
                <dd>{group.interest}</dd>
              </div>
              <div>
                <dt>Members</dt>
                <dd>{group.members} (examples)</dd>
              </div>
            </dl>
            <p className="feature-note">
              Google sign-in and group membership are part of the next milestone.
            </p>
            <button className="primary-button" disabled>
              Join group · Coming soon
            </button>
          </div>
        )}
        {tab === 'Plans' && (
          <div className="about-group">
            <span className="eyebrow">A reason to get together</span>
            <h2>{plan}</h2>
            <p>
              This sample shows how a group can organise a shared activity. A real date, location
              and RSVP will appear here when Plans is available.
            </p>
            <div className="plan-detail">
              <CalendarDays size={22} aria-hidden="true" />
              <span>
                Example time: 7:00 PM
                <br />
                <small>8 example attendees · Location to be decided</small>
              </span>
            </div>
            <button className="primary-button" disabled>
              RSVP · Coming soon
            </button>
          </div>
        )}
      </div>
      {tab === 'Chat' && (
        <div className="composer">
          <Plus size={21} aria-hidden="true" />
          <input aria-label="Group message" placeholder="Messaging is coming soon" disabled />
          <button className="send-button" aria-label="Send message (coming soon)" disabled>
            <Send size={19} />
          </button>
        </div>
      )}
    </section>
  );
}

export function App() {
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
  const [selectedGroup, setSelectedGroup] = useState<ExampleGroup | null>(null);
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
      group.areas.includes(area) &&
      (interest === 'All' || group.interest === interest) &&
      `${group.name} ${group.description} ${group.interest}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase().trim()),
  );
  function closeGroup() {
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
  return (
    <>
      <div className="preview-note">
        <span className="preview-badge">Development preview</span>
        <span>Communities, members and conversations are examples.</span>
      </div>
      <div className="app-shell">
        <header className="app-header">
          <a href="/" className="brand-link" aria-label="Aaspaas home">
            <img src={logo} width="160" height="54" alt="Aaspaas" />
          </a>
          <nav aria-label="Main navigation" className="main-nav">
            <button
              onClick={closeGroup}
              aria-current={!selectedGroup && !showProfile ? 'page' : undefined}
            >
              Explore
            </button>
            <button disabled title="Group membership is coming next">
              My groups
            </button>
            <button disabled title="Messaging is coming next">
              Chats
            </button>
          </nav>
          {user ? (
            <button
              className="profile-button"
              aria-label="My profile"
              onClick={() => {
                setProfileOpen(true);
                setSelectedGroup(null);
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
        <main>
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
                setSelectedGroup(null);
                if (session.user?.locality) setArea(session.user.locality);
                setInterest(session.user?.interests[0] ?? 'All');
              }}
              onSignOut={async () => {
                await auth.signOut();
                setProfileOpen(false);
              }}
              onBack={() => setProfileOpen(false)}
            />
          ) : selectedGroup ? (
            <GroupPreview key={selectedGroup.id} group={selectedGroup} onClose={closeGroup} />
          ) : (
            <>
              <div className="area-row">
                <label className="area-picker">
                  <MapPin size={17} aria-hidden="true" />
                  <span className="sr-only">Choose your area</span>
                  <select value={area} onChange={(event) => setArea(event.target.value)}>
                    {Array.from(
                      new Set([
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
              <section className="discovery-heading" aria-labelledby="discovery-title">
                <div>
                  <span className="eyebrow">Good company starts nearby</span>
                  <h1 id="discovery-title">Find your people nearby.</h1>
                  <p>Study, play and grow together.</p>
                </div>
                <label className="search-field">
                  <Search size={19} aria-hidden="true" />
                  <span className="sr-only">Search groups or interests</span>
                  <input
                    type="search"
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
                    <h2 id="groups-title">Groups near you</h2>
                    <p>A shared interest. A familiar place. A fresh start.</p>
                  </div>
                  <span aria-live="polite">
                    {groups.length} example {groups.length === 1 ? 'group' : 'groups'}
                  </span>
                </div>
                {groups.length ? (
                  <div className="group-grid">
                    {groups.map((group) => (
                      <article key={group.id} className="group-card">
                        <GroupImage group={group} />
                        <div className="group-content">
                          <span className="group-interest">
                            {group.interest === 'Study' ? 'Study & exams' : group.interest}
                          </span>
                          <h3>{group.name}</h3>
                          <p>{group.description}</p>
                          <div className="group-meta">
                            <span>
                              <Users size={13} aria-hidden="true" />
                              {group.members} members
                            </span>
                            <span>
                              <MapPin size={13} aria-hidden="true" />
                              {group.areas.join(' & ')}
                            </span>
                          </div>
                          <div className="group-bottom">
                            <span className="sample-label">Sample community</span>
                            <button
                              className="secondary-button"
                              id={`view-${group.id}`}
                              aria-label={`View group: ${group.name}`}
                              onClick={(event) => showGroup(group, event.currentTarget)}
                            >
                              View group <ChevronRight size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state" role="status">
                    <Users size={28} aria-hidden="true" />
                    <h3>No matching example groups</h3>
                    <p>Try Dhampur or Sherkot, a different interest, or another search.</p>
                    <button
                      className="secondary-button"
                      onClick={() => {
                        setArea('Dhampur');
                        setInterest('All');
                        setSearch('');
                      }}
                    >
                      Explore examples
                    </button>
                  </div>
                )}
              </section>
              <section className="create-strip">
                <span className="create-icon">
                  <Users size={23} aria-hidden="true" />
                </span>
                <div>
                  <h2>Something missing? Start a little community.</h2>
                  <p>Your idea could be someone else’s reason to join in.</p>
                </div>
                <button
                  className="secondary-button"
                  disabled
                  title="Group creation follows Google sign-in and membership permissions"
                >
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
        {!selectedGroup && !showProfile && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <button
              onClick={closeGroup}
              aria-current={!selectedGroup && !showProfile ? 'page' : undefined}
            >
              <Compass size={21} />
              Explore
            </button>
            <button disabled title="Group membership is coming next">
              <Users size={21} />
              My groups
            </button>
            <button disabled title="Messaging is coming next">
              <MessageCircle size={21} />
              Chats
            </button>
            <button onClick={() => (user ? setProfileOpen(true) : setShowSignIn(true))}>
              <UserRound size={21} />
              Profile
            </button>
          </nav>
        )}
      </div>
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
