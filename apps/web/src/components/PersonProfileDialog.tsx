import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X, MapPin, Link2 } from 'lucide-react';
import { specificInterestLabel, type Person } from '@aaspaas/contracts';
import { useDialog } from '../hooks/use-dialog';
import { useTranslation } from '../i18n';
export type ProfileOrigin = Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>;
export function PersonProfileDialog({
  person: p,
  initials,
  tone,
  origin,
  onClose,
  children,
}: {
  person: Person;
  initials: string;
  tone: number;
  origin: ProfileOrigin;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useDialog(dialog);
  useEffect(() => {
    const element = dialog.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = element.getBoundingClientRect();
    const animation = element.animate(
      [
        {
          transform: `translate(${origin.x + origin.width / 2 - target.x - target.width / 2}px, ${origin.y + origin.height / 2 - target.y - target.height / 2}px) scale(${Math.min(0.85, origin.width / target.width)}, .65)`,
          opacity: 0.3,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
    return () => animation.cancel();
  }, [origin]);
  return (
    <dialog
      ref={dialog}
      className="person-profile-dialog"
      aria-labelledby={title}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target !== dialog.current) return;
        const rect = dialog.current.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          onClose();
      }}
    >
      <button
        type="button"
        data-initial-focus
        className="icon-button profile-dialog-close"
        aria-label={t('Close profile details')}
        onClick={onClose}
      >
        <X size={19} />
      </button>
      <span className={`person-avatar avatar-tone-${tone}`} aria-hidden="true">
        {initials}
      </span>
      <h2 id={title}>
        {p.displayName} <span>{p.age}</span>
      </h2>
      <p className="profile-dialog-area">
        <MapPin size={13} aria-hidden="true" />
        {p.locality}
        {p.locality !== p.district ? `, ${p.district}` : ''}
      </p>
      <p className="profile-dialog-purpose">
        {p.purpose || t('Here to connect over shared interests.')}
      </p>
      {p.gender && (
        <p className="person-gender">
          {p.gender === 'female'
            ? t('Woman')
            : p.gender === 'male'
              ? t('Man')
              : p.gender === 'non_binary'
                ? t('Non-binary')
                : t('Prefer not to say')}
        </p>
      )}
      <h3>{t('Your interests')}</h3>
      <div className="person-tags">
        {p.interests.map((interest) => (
          <span key={interest} className={p.sharedInterests.includes(interest) ? 'is-shared' : ''}>
            {interest === 'Study' ? t('Study & exams') : t(interest)}
          </span>
        ))}
      </div>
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
      {(p.sharedInterests.length > 0 || p.sharedSpecificInterests.length > 0) && (
        <p className="profile-shared-note">
          <Link2 size={14} aria-hidden="true" />
          {t('Highlighted interests are shared with you.')}
        </p>
      )}
      {children}
      <p className="profile-dialog-note">
        {p.status === 'accepted'
          ? t('You’re connected. You can say hello now.')
          : t('Send a request. Chat opens after they accept.')}
      </p>
    </dialog>
  );
}
