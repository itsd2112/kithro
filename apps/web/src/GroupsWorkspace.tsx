import { useTranslation } from './i18n';
import { ListPlaceholder } from './components/ListPlaceholder';
import { CreateGroupDialog } from './components/CreateGroupDialog';
import { LiveGroupDetail } from './components/LiveGroupDetail';
import { CommunityCard } from './components/CommunityCard';
import { ExampleGroupPreview as GroupPreview } from './components/ExampleGroupPreview';
import { useGroups } from './hooks/use-groups';
import { useEffect, useRef, useState } from 'react';
import {
  interestSchema,
  type Interest,
  type CommunityGroup,
  type AccountProfile,
} from '@aaspaas/contracts';
import { MapPin, Plus, Search, Users } from 'lucide-react';
import { exampleGroups, type ExampleGroup } from './data/example-groups';

export function GroupsWorkspace({
  user,
  csrfToken,
  onSignIn,
  onProfile,
  active = true,
}: {
  user: AccountProfile | null;
  csrfToken: string | null;
  onSignIn: () => void;
  onProfile: () => void;
  active?: boolean;
}) {
  const { t } = useTranslation();

  const [area, setArea] = useState(user?.locality ?? 'Dhampur');
  const [interest, setInterest] = useState<Interest | 'All'>(user?.interests[0] ?? 'All');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'nearby' | 'mine'>('nearby');
  const nearbyFilters = useRef({ interest, search });
  const mineFilters = useRef<{ interest: Interest | 'All'; search: string }>({
    interest: 'All',
    search: '',
  });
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
    active,
  );
  const lastGroupButton = useRef<HTMLButtonElement | null>(null);
  const initializedAccount = useRef<string | null>(user?.onboarded ? user.id : null);
  useEffect(() => {
    if (user?.onboarded && initializedAccount.current !== user.id) {
      setArea(user.locality ?? 'Dhampur');
      setInterest(user.interests[0] ?? 'All');
      initializedAccount.current = user.id;
    } else if (!user) initializedAccount.current = null;
  }, [user]);
  const groups = exampleGroups.filter(
    (group) =>
      (!area || group.areas.includes(area)) &&
      (interest === 'All' || group.interest === interest) &&
      `${group.name} ${group.description} ${t(group.interest)}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase().trim()),
  );
  useEffect(() => {
    if (active && !selectedLive && !selectedGroup)
      document.getElementById('discovery-title')?.focus({ preventScroll: true });
  }, [active, view, selectedLive, selectedGroup]);
  function closeGroup() {
    const restoreFocus = Boolean(selectedLive || selectedGroup);
    setSelectedLive(null);
    setSelectedGroup(null);
    requestAnimationFrame(() => {
      if (restoreFocus && lastGroupButton.current)
        document.getElementById(lastGroupButton.current.id)?.focus({ preventScroll: true });
    });
  }
  function showGroup(group: ExampleGroup, button: HTMLButtonElement) {
    lastGroupButton.current = button;
    setSelectedGroup(group);
    window.scrollTo({ top: 0 });
  }
  function explore() {
    if (view === 'mine') {
      mineFilters.current = { interest, search };
      setInterest(nearbyFilters.current.interest);
      setSearch(nearbyFilters.current.search);
    }
    closeGroup();
    setView('nearby');
  }
  function openMine() {
    if (!user) {
      onSignIn();
      return;
    }
    if (view === 'nearby') {
      nearbyFilters.current = { interest, search };
      setInterest(mineFilters.current.interest);
      setSearch(mineFilters.current.search);
    }
    closeGroup();
    setView('mine');
  }
  function openCreate() {
    if (!user) {
      onSignIn();
      return;
    }
    if (!user.onboarded) {
      onProfile();
      return;
    }
    setCreateOpen(true);
  }
  return (
    <>
      <nav className="group-navigation" aria-label={t('Group navigation')}>
        <button
          onClick={explore}
          aria-current={view === 'nearby' && !selectedLive && !selectedGroup ? 'page' : undefined}
        >
          {t('Explore groups')}
        </button>
        <button
          onClick={openMine}
          aria-current={view === 'mine' && !selectedLive && !selectedGroup ? 'page' : undefined}
        >
          {t('My groups')}
        </button>
      </nav>
      <div className="group-workspace-content">
        {selectedLive ? (
          <LiveGroupDetail
            key={selectedLive.id}
            active={active}
            group={selectedLive}
            csrfToken={csrfToken}
            onSignIn={onSignIn}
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
            <div className="area-row">
              {view === 'nearby' ? (
                <label className="area-picker">
                  <MapPin size={17} aria-hidden="true" />
                  <span className="sr-only">{t('Choose your area')}</span>
                  <select value={area} onChange={(event) => setArea(event.target.value)}>
                    <option value="">{t('All areas')}</option>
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
              ) : (
                <span className="area-context">{t('Your groups across all areas')}</span>
              )}
            </div>
            <section className="discovery-heading" aria-labelledby="discovery-title">
              <div>
                <span className="eyebrow">{t('Good company starts nearby')}</span>
                <h1 id="discovery-title" tabIndex={-1}>
                  {view === 'mine' ? t('Your groups.') : t('Find a group near you.')}
                </h1>
                <p>{t('Study, play and grow together.')}</p>
              </div>
              <label className="search-field">
                <Search size={19} aria-hidden="true" />
                <span className="sr-only">{t('Search groups or interests')}</span>
                <input
                  type="search"
                  maxLength={100}
                  enterKeyHint="search"
                  placeholder={t('Search groups or interests')}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </section>
            <div className="interest-filters" aria-label={t('Filter by interest')}>
              {(['All', ...interestSchema.options] as const).map((item) => (
                <button
                  key={item}
                  aria-pressed={interest === item}
                  onClick={() => setInterest(item)}
                >
                  {item === 'All'
                    ? t('All groups')
                    : item === 'Study'
                      ? t('Study & exams')
                      : t(item)}
                </button>
              ))}
            </div>
            <section id="groups" aria-labelledby="groups-title">
              <div className="section-heading">
                <div>
                  <h2 id="groups-title" tabIndex={-1}>
                    {view === 'mine' ? t('My groups') : t('Groups near you')}
                  </h2>
                  <p>
                    {view === 'mine'
                      ? t('Your communities, all in one place.')
                      : t('A shared interest. A familiar place. A fresh start.')}
                  </p>
                </div>
                <button className="secondary-button" onClick={openCreate}>
                  <Plus size={15} aria-hidden="true" />
                  {t('New group')}
                </button>
              </div>
              {live.error && (
                <div className="auth-notice" role="alert">
                  <span>{t(live.error)}</span>
                  <button className="text-button" onClick={live.reload}>
                    {t('Retry groups')}
                  </button>
                </div>
              )}
              <div className="group-results" aria-busy={live.loading}>
                {live.loading && !live.hasLoaded ? (
                  <ListPlaceholder label="Finding your communities…" />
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
                          {live.moreLoading ? t('Loading…') : t('Load more groups')}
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
                          ? t('No matching groups')
                          : view === 'mine'
                            ? t('No groups joined yet')
                            : t('No groups here yet')}
                      </h3>
                      <p>
                        {view === 'mine'
                          ? t('Find a community in Explore, or start one of your own.')
                          : t('Start a little community for people who share your interests.')}
                      </p>
                      <button
                        className="secondary-button"
                        onClick={view === 'mine' ? explore : openCreate}
                      >
                        {view === 'mine' ? t('Explore groups') : t('Start the first group')}
                      </button>
                    </div>
                  )
                )}
              </div>
            </section>
            {view === 'nearby' && (
              <section className="example-section">
                <button
                  className="text-button"
                  aria-expanded={showExamples}
                  onClick={() => setShowExamples((value) => !value)}
                >
                  {showExamples ? t('Hide example communities') : t('See example communities')}
                </button>
                {showExamples && (
                  <>
                    <h2>{t('Illustrative examples')}</h2>
                    <p className="feature-note">
                      {t('These are sample communities, not real groups or members.')}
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
                        {t('Try Dhampur or Sherkot to see example communities.')}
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
                <h2>{t('Something missing? Start a little community.')}</h2>
                <p>{t('Your idea could be someone else’s reason to join in.')}</p>
              </div>
              <button className="secondary-button" onClick={openCreate}>
                {t('Create a group ')}
                <Plus size={16} aria-hidden="true" />
              </button>
            </section>
          </>
        )}
      </div>
      {createOpen && user?.onboarded && csrfToken && (
        <CreateGroupDialog
          user={user}
          csrfToken={csrfToken}
          onClose={() => setCreateOpen(false)}
          onCreated={(group) => {
            if (view === 'mine') mineFilters.current = { interest, search };
            nearbyFilters.current = { interest: 'All', search: '' };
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
    </>
  );
}
