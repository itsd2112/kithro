import { useTranslation } from '../i18n';
import { ReportButton } from './Reporting';
import { MapPin, MessageCircle, UserPlus } from 'lucide-react';
import { specificInterestLabel, type Person } from '@aaspaas/contracts';
type Action = 'request' | 'accept' | 'decline' | 'cancel' | 'remove' | 'block';
export function PersonCard({
  person: p,
  busy,
  pending = false,
  onAction,
  onChat,
  onConnections,
}: {
  person: Person;
  busy: boolean;
  pending?: boolean;
  onAction: (action: Action, person: Person) => void;
  onChat: (person: Person) => void;
  onConnections?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <article className="person-card">
      <div className="person-heading">
        <span className="person-avatar" aria-hidden="true">
          {p.displayName.slice(0, 1).toLocaleUpperCase()}
        </span>
        <div>
          <h3>
            {p.displayName} <span>{p.age}</span>
          </h3>
          <p>
            <MapPin size={13} aria-hidden="true" />
            {p.locality}, {p.district}
          </p>
        </div>
      </div>
      {p.gender && (
        <p className="person-gender">
          {p.gender === 'female' ? t('Woman') : p.gender === 'male' ? t('Man') : t('Non-binary')}
        </p>
      )}
      <p className="person-purpose">{p.purpose || t('Here to connect over shared interests.')}</p>
      {p.sharedSpecificInterests.length > 0 && (
        <p className="specific-match">
          {p.sharedSpecificInterests.map((id) => t(specificInterestLabel(id))).join(' · ')}
          {t(' in common')}
        </p>
      )}
      {p.specificInterests.length > 0 && (
        <div
          className="person-specifics"
          aria-label={t("{name}'s specific interests", { name: p.displayName })}
        >
          {p.specificInterests.map((id) => (
            <span key={id} className={p.sharedSpecificInterests.includes(id) ? 'is-shared' : ''}>
              {t(specificInterestLabel(id))}
            </span>
          ))}
        </div>
      )}
      <div className="person-tags">
        {p.sharedInterests.map((i) => (
          <span key={i}>{i === 'Study' ? t('Study & exams') : t(i)}</span>
        ))}
      </div>
      {p.status === 'none' && (
        <p className="card-connection-hint">{t('Send a request. Chat opens after they accept.')}</p>
      )}
      <div className="person-actions">
        {p.status === 'none' && (
          <button className="primary-button" disabled={busy} onClick={() => onAction('request', p)}>
            <UserPlus size={15} />
            {pending ? t('Sending…') : t('Connect')}
          </button>
        )}
        {p.status === 'outgoing' && (
          <>
            <span className="request-status">{t('Request sent')}</span>
            <button className="text-button" disabled={busy} onClick={() => onAction('cancel', p)}>
              {t('Cancel request')}
            </button>
          </>
        )}
        {p.status === 'incoming' &&
          (onConnections ? (
            <button className="primary-button" onClick={onConnections}>
              {t('Review request')}
            </button>
          ) : (
            <>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => onAction('accept', p)}
              >
                {pending ? t('Accepting…') : t('Accept request')}
              </button>
              <button
                className="text-button"
                disabled={busy}
                onClick={() => onAction('decline', p)}
              >
                {t('Decline')}
              </button>
            </>
          ))}
        {p.status === 'accepted' && (
          <>
            <button className="primary-button" onClick={() => onChat(p)}>
              <MessageCircle size={15} />
              {t('Chat')}
            </button>
            {!onConnections && (
              <button className="text-button" disabled={busy} onClick={() => onAction('remove', p)}>
                {t('Remove')}
              </button>
            )}
          </>
        )}
        {p.status === 'cooldown' && (
          <span className="request-status">{t('You can reconnect after seven days')}</span>
        )}
        <details className="person-menu">
          <summary aria-label={t('Options for {name}', { name: p.displayName })}>•••</summary>
          <div>
            <ReportButton type="person" targetId={p.id} label={p.displayName}>
              {t('Report person')}
            </ReportButton>
            <button disabled={busy} onClick={() => onAction('block', p)}>
              {t('Block person')}
            </button>
          </div>
        </details>
      </div>
    </article>
  );
}
