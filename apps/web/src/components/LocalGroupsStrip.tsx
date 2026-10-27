import { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, Dumbbell, Trophy, Users, Plus } from 'lucide-react';
import type { CommunityGroup } from '@aaspaas/contracts';
import { fetchGroups } from '../lib/groups';
import { useTranslation } from '../i18n';

export function LocalGroupsStrip({
  locality,
  district,
  onBrowse,
  onCreate,
  onOpen,
}: {
  locality: string;
  district: string;
  onBrowse: () => void;
  onCreate: () => void;
  onOpen: (group: CommunityGroup) => void;
}) {
  const { t } = useTranslation();
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetchGroups(
      { locality: locality || undefined, district: district || undefined },
      null,
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) setGroups(result.groups.slice(0, 2));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [locality, district, attempt]);
  return (
    <section className="local-groups-strip" aria-labelledby="local-groups-title">
      <header className="local-groups-heading">
        <div>
          <h2 id="local-groups-title">{t('Good company, around you.')}</h2>
          <p>{locality || district || t('All areas')}</p>
        </div>
        <button className="text-button" onClick={onBrowse}>
          {t('Explore groups')}
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      </header>
      {loading ? (
        <p className="local-groups-status" role="status">
          {t('Loading groups…')}
        </p>
      ) : error ? (
        <div className="local-groups-status">
          <p>{t('Could not load groups. Please try again.')}</p>
          <button className="text-button" onClick={() => setAttempt((n) => n + 1)}>
            {t('Retry')}
          </button>
        </div>
      ) : null}
      <div className="local-groups-tiles">
        {!loading &&
          !error &&
          (groups.length ? (
            groups.map((group) => {
              const Icon =
                group.interest === 'Study'
                  ? BookOpen
                  : group.interest === 'Fitness'
                    ? Dumbbell
                    : group.interest === 'Sports'
                      ? Trophy
                      : Users;
              return (
                <button
                  key={group.id}
                  className="local-group-tile"
                  aria-label={t('Open group: {name}', { name: group.name })}
                  onClick={() => onOpen(group)}
                >
                  <span className="local-group-icon">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <span className="local-group-copy">
                    <strong>{group.name}</strong>
                    <small>
                      {group.members === 1
                        ? t('1 member')
                        : t('{count} members', { count: group.members })}{' '}
                      · {group.locality}
                    </small>
                  </span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              );
            })
          ) : (
            <p className="local-groups-status">
              {t('No groups here yet. Start one around something you enjoy.')}
            </p>
          ))}
        <button className="local-group-tile is-create" onClick={onCreate}>
          <span className="local-group-icon">
            <Plus size={19} aria-hidden="true" />
          </span>
          <span className="local-group-copy">
            <strong>{t('Your interest. Your little circle.')}</strong>
            <small>{t('Start a group')}</small>
          </span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
