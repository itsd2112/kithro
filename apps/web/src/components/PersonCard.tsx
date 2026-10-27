import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PersonProfileDialog, type ProfileOrigin } from './PersonProfileDialog';
import { useTranslation } from '../i18n';
import { ReportButton } from './Reporting';
import {
  MapPin,
  MessageCircle,
  UserPlus,
  Link2,
  ArrowUpRight,
  BookOpen,
  Dumbbell,
  Trophy,
  Users,
  Check,
} from 'lucide-react';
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
  const article = useRef<HTMLElement>(null);
  const [origin, setOrigin] = useState<ProfileOrigin | null>(null);
  const openProfile = () => {
    const rect = article.current?.getBoundingClientRect();
    if (rect) setOrigin({ x: rect.x, y: rect.y, width: rect.width, height: rect.height });
  };
  const act = (action: Action) => {
    setOrigin(null);
    onAction(action, p);
  };
  const category = p.interests[0];
  const Icon =
    category === 'Study'
      ? BookOpen
      : category === 'Fitness'
        ? Dumbbell
        : category === 'Sports'
          ? Trophy
          : Users;

  const words = p.displayName.trim().split(/\s+/);
  const initials =
    [Array.from(words[0] ?? '')[0], words.length > 1 ? Array.from(words.at(-1) ?? '')[0] : '']
      .filter(Boolean)
      .join('')
      .toLocaleUpperCase() || '?';
  const tone = Array.from(p.id).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 4;
  const shared = p.sharedSpecificInterests.length
    ? p.sharedSpecificInterests.map((id) => t(specificInterestLabel(id)))
    : p.sharedInterests.map((interest) =>
        interest === 'Study' ? t('Study & exams') : t(interest),
      );
  const controls = (
    <>
      {p.status === 'none' && (
        <button className="primary-button" disabled={busy} onClick={() => act('request')}>
          <UserPlus size={15} />
          {pending ? t('Sending…') : t('Connect')}
        </button>
      )}
      {p.status === 'outgoing' && (
        <>
          <span className="request-status is-sent">
            <Check size={14} aria-hidden="true" />
            {t('Request sent')}
          </span>
          <button className="text-button" disabled={busy} onClick={() => act('cancel')}>
            {t('Cancel request')}
          </button>
        </>
      )}
      {p.status === 'incoming' &&
        (onConnections ? (
          <button
            className="primary-button"
            onClick={() => {
              setOrigin(null);
              onConnections?.();
            }}
          >
            {t('Review request')}
          </button>
        ) : (
          <>
            <button className="primary-button" disabled={busy} onClick={() => act('accept')}>
              {pending ? t('Accepting…') : t('Accept request')}
            </button>
            <button className="text-button" disabled={busy} onClick={() => act('decline')}>
              {t('Decline')}
            </button>
          </>
        ))}
      {p.status === 'accepted' && (
        <>
          <button
            className="primary-button"
            onClick={() => {
              setOrigin(null);
              onChat(p);
            }}
          >
            <MessageCircle size={15} />
            {t('Chat')}
          </button>
          {!onConnections && (
            <button className="text-button" disabled={busy} onClick={() => act('remove')}>
              {t('Remove')}
            </button>
          )}
        </>
      )}
      {p.status === 'cooldown' && (
        <span className="request-status">{t('You can reconnect after seven days')}</span>
      )}
    </>
  );
  return (
    <>
      <article
        ref={article}
        className="person-card discovery-person-card"
        onPointerMove={(event) => {
          if (
            event.pointerType !== 'mouse' ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
          )
            return;
          const rect = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty('--pointer-x', `${event.clientX - rect.left}px`);
          event.currentTarget.style.setProperty('--pointer-y', `${event.clientY - rect.top}px`);
        }}
      >
        <div className="person-card-top">
          <span className={`person-avatar avatar-tone-${tone}`} aria-hidden="true">
            {initials}
          </span>
          <div className="person-heading">
            <div>
              <h3>
                <button
                  type="button"
                  className="person-name-button"
                  aria-label={t('View profile of {name}', { name: p.displayName })}
                  aria-haspopup="dialog"
                  onClick={openProfile}
                >
                  {p.displayName}
                </button>{' '}
                <span>{p.age}</span>
              </h3>
              <p>
                <MapPin size={13} aria-hidden="true" />
                {p.locality}
                {p.locality !== p.district ? `, ${p.district}` : ''}
              </p>
            </div>
          </div>
          <details className="person-menu">
            <summary aria-label={t('Options for {name}', { name: p.displayName })}>•••</summary>
            <div>
              <ReportButton type="person" targetId={p.id} label={p.displayName}>
                {t('Report person')}
              </ReportButton>
              <button disabled={busy} onClick={() => act('block')}>
                {t('Block person')}
              </button>
            </div>
          </details>
        </div>
        <div className="person-context-row">
          {category && (
            <span className="person-category">
              <Icon size={13} aria-hidden="true" />
              {category === 'Study' ? t('Study & exams') : t(category)}
            </span>
          )}
          {p.status === 'accepted' && <span className="person-connected">{t('Connected')}</span>}
        </div>
        <p className="person-purpose">{p.purpose || t('Here to connect over shared interests.')}</p>
        <div className="person-preview-tags">
          {p.specificInterests.slice(0, 2).map((id) => (
            <span key={id} className={p.sharedSpecificInterests.includes(id) ? 'is-shared' : ''}>
              {t(specificInterestLabel(id))}
            </span>
          ))}
        </div>
        {shared.length > 0 && (
          <div className="person-match-reason">
            <Link2 size={14} aria-hidden="true" />
            <span>{t('{interests} in common', { interests: shared.slice(0, 2).join(' · ') })}</span>
            {shared.length > 2 && <small>+{shared.length - 2}</small>}
          </div>
        )}
        <div className="person-actions">
          {controls}
          <button
            type="button"
            className="person-view-button"
            aria-label={t('More about {name}', { name: p.displayName })}
            aria-haspopup="dialog"
            onClick={openProfile}
          >
            <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </div>
        {p.status === 'none' && (
          <p className="card-connection-hint">
            {t('Send a request. Chat opens after they accept.')}
          </p>
        )}
      </article>
      {origin &&
        createPortal(
          <PersonProfileDialog
            person={p}
            initials={initials}
            tone={tone}
            origin={origin}
            onClose={() => setOrigin(null)}
          >
            <div className="person-actions">{controls}</div>
          </PersonProfileDialog>,
          document.body,
        )}
    </>
  );
}
