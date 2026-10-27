import { ArrowRight, BookOpen, Dumbbell, MapPin, Users } from 'lucide-react';
import type { AccountProfile } from '@aaspaas/contracts';
import { useTranslation } from '../i18n';
import { AreaSelector } from './AreaSelector';
export function PeopleWelcome({
  user,
  area,
  setArea,
  loading,
  onSignIn,
}: {
  user?: AccountProfile | null;
  area: string | null;
  setArea: (value: string) => void;
  loading: boolean;
  onSignIn: () => void;
}) {
  const { t } = useTranslation();
  return user ? (
    <header className="discovery-welcome">
      <div>
        <span className="discovery-eyebrow">
          <i aria-hidden="true" />
          {t('Find your little circle')}
        </span>
        <h1 tabIndex={-1}>
          {t('Your kind of people.')} <em>{t('Closer.')}</em>
        </h1>
        <p>{t('Same interests. A familiar place. Someone to start with.')}</p>
      </div>
      <AreaSelector compact label={t('People area')} value={area} onChange={setArea} home={user} />
    </header>
  ) : (
    <section className="people-hero guest-hero">
      <span className="eyebrow">
        <MapPin size={14} />
        {t('NCR & Western UP')}
      </span>
      <h1 tabIndex={-1}>
        {t('Your kind of people.')} <em>{t('Closer.')}</em>
      </h1>
      <p>{t('A study partner. A gym buddy. Someone to learn with.')}</p>
      <button className="primary-button" disabled={loading} onClick={onSignIn}>
        {t('Find your people')}
        <ArrowRight size={16} />
      </button>
      <div className="purpose-notes" aria-label={t('Ways to connect')}>
        <span>
          <BookOpen size={16} />
          {t('Study together')}
        </span>
        <span>
          <Dumbbell size={16} />
          {t('Gym & fitness')}
        </span>
        <span>
          <Users size={16} />
          {t('Sports & hobbies')}
        </span>
      </div>
    </section>
  );
}
