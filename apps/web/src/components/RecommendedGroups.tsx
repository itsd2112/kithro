import { useEffect, useRef, useState } from 'react';
import { ArrowRight, MapPin, Users } from 'lucide-react';
import type { CommunityGroup } from '@aaspaas/contracts';
import { changeMembership, fetchRecommendedGroups } from '../lib/groups';
import { useTranslation } from '../i18n';

export function RecommendedGroups({
  csrfToken,
  onSkip,
  onBrowse,
  onCreate,
  onOpen,
}: {
  csrfToken: string;
  onSkip: () => void;
  onBrowse: () => void;
  onCreate: () => void;
  onOpen: (group: CommunityGroup) => void;
}) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchRecommendedGroups(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setGroups(result.groups);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load groups. Please try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retry]);

  async function join(group: CommunityGroup) {
    if (busy) return;
    setBusy(group.id);
    setError('');
    try {
      const updated = await changeMembership(group.id, true, csrfToken);
      setGroups((current) => current.map((item) => (item.id === group.id ? updated : item)));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not update membership.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="recommended-groups" aria-labelledby="recommended-groups-title">
      <div className="recommended-groups-heading">
        <div>
          <span className="eyebrow">{t('A good place to start')}</span>
          <h1 id="recommended-groups-title" ref={heading} tabIndex={-1}>
            {t('Groups for your interests')}
          </h1>
          <p>{t('Meet people with shared interests in your town or district.')}</p>
        </div>
        <button className="text-button recommended-skip" type="button" onClick={onSkip}>
          {t('Skip for now')}
        </button>
      </div>
      {loading && <p role="status">{t('Loading groups…')}</p>}
      {error && (
        <div className="recommended-error" role="alert">
          <span>{t(error)}</span>
          {!groups.length && (
            <button className="text-button" onClick={() => setRetry((value) => value + 1)}>
              {t('Retry')}
            </button>
          )}
        </div>
      )}
      {!loading && !error && !groups.length && (
        <div className="recommended-empty">
          <h2>{t('No matching groups in your area yet')}</h2>
          <p>{t('Explore other groups or start one for your interest.')}</p>
        </div>
      )}
      {!loading && groups.length > 0 && (
        <div className="recommended-grid">
          {groups.map((group) => (
            <article className="recommended-card" key={group.id}>
              <span className="recommended-interest">
                {group.interest === 'Study' ? t('Study & exams') : t(group.interest)}
              </span>
              <h2>{group.name}</h2>
              <p>{group.description}</p>
              <div className="recommended-meta">
                <span>
                  <MapPin size={15} aria-hidden="true" /> {group.locality}, {group.district}
                </span>
                <span>
                  <Users size={15} aria-hidden="true" />{' '}
                  {group.members === 1
                    ? t('1 member')
                    : t('{count} members', { count: group.members })}
                </span>
              </div>
              <div className="recommended-actions">
                <button className="secondary-button" type="button" onClick={() => onOpen(group)}>
                  {t('View group')}
                </button>
                {group.membership ? (
                  <span className="membership-badge">{t('Joined')}</span>
                ) : (
                  <button
                    className="primary-button"
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => void join(group)}
                  >
                    {busy === group.id ? t('Joining…') : t('Join group')}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="recommended-footer">
        <button className="secondary-button" type="button" onClick={onBrowse}>
          {t('Explore groups')}
        </button>
        <button className="text-button" type="button" onClick={onCreate}>
          {t('Create a group')} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
