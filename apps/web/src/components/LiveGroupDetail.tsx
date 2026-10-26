import { useTranslation } from '../i18n';
import { ReportButton } from './Reporting';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Users, MapPin, Check, MessageCircle } from 'lucide-react';
import type { CommunityGroup } from '@aaspaas/contracts';
import { GroupChat } from './GroupChat';
import { changeMembership } from '../lib/groups';
export function LiveGroupDetail({
  group,
  active = true,
  csrfToken,
  onClose,
  onSignIn,
  onUpdated,
}: {
  group: CommunityGroup;
  active?: boolean;
  csrfToken: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onUpdated: (group: CommunityGroup) => void;
}) {
  const { t } = useTranslation();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [group.id]);
  async function membership(join: boolean) {
    if (!csrfToken) {
      onSignIn();
      return;
    }
    setBusy(true);
    setError('');
    try {
      onUpdated(await changeMembership(group.id, join, csrfToken));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not update membership.');
    } finally {
      setBusy(false);
    }
  }
  if (unavailable)
    return (
      <section className="live-group">
        <button className="text-button" onClick={onClose}>
          <ArrowLeft size={17} />
          {t('Back to groups')}
        </button>
        <h1>{t('This group is unavailable')}</h1>
        <p className="form-error" role="alert">
          {t(error)}
        </p>
      </section>
    );
  return (
    <section className="live-group" aria-labelledby="live-group-title">
      <button className="text-button" onClick={onClose}>
        <ArrowLeft size={17} aria-hidden="true" />
        {t('Back to groups')}
      </button>
      <span className="eyebrow">
        {t(group.interest)}
        {t(' community')}
      </span>
      <h1 id="live-group-title" ref={heading} tabIndex={-1}>
        {group.name}
      </h1>
      <div className="live-group-meta">
        <span>
          <MapPin size={15} aria-hidden="true" />
          {group.locality}, {group.district}
        </span>
        <span>
          <Users size={15} aria-hidden="true" />
          {group.members} {group.members === 1 ? t('member') : t('members')}
        </span>
      </div>
      <p className="live-group-description">{group.description}</p>
      {group.membership !== 'owner' && (
        <ReportButton type="group" targetId={group.id} label={group.name}>
          {t('Report group')}
        </ReportButton>
      )}
      <div className="membership-actions">
        {group.membership ? (
          <>
            <span className="membership-badge">
              <Check size={15} aria-hidden="true" />
              {group.membership === 'owner' ? t('You created this group') : t('You’re a member')}
            </span>
            {group.membership === 'member' && (
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => void membership(false)}
              >
                {busy ? t('Updating…') : t('Leave group')}
              </button>
            )}
          </>
        ) : (
          <button className="primary-button" disabled={busy} onClick={() => void membership(true)}>
            {busy ? t('Joining…') : csrfToken ? t('Join group') : t('Sign in to join')}
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {t(error)}
        </p>
      )}
      {group.membership && csrfToken ? (
        <GroupChat
          key={group.id}
          group={group}
          csrfToken={csrfToken}
          active={active}
          onRevoked={(message, closed) => {
            setError(message);
            setUnavailable(Boolean(closed));
            onUpdated({ ...group, membership: null });
          }}
        />
      ) : (
        <div className="coming-next">
          <MessageCircle size={22} aria-hidden="true" />
          <div>
            <h2>{t('Talk with your group.')}</h2>
            <p>{t('Join this group to read and send messages.')}</p>
          </div>
        </div>
      )}
    </section>
  );
}
