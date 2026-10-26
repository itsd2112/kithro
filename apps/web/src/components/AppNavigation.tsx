import { useTranslation } from '../i18n';
import { Compass, MessageCircle, Users, UserRound } from 'lucide-react';
export type AppSection = 'people' | 'connections' | 'groups' | 'profile';
const sections = [
  { id: 'people', label: 'People nearby', mobileLabel: 'People', icon: Compass },
  { id: 'connections', label: 'Connections', mobileLabel: 'Connections', icon: MessageCircle },
  { id: 'groups', label: 'Groups', mobileLabel: 'Groups', icon: Users },
  { id: 'profile', label: 'Profile', mobileLabel: 'Profile', icon: UserRound },
] as const;
export function AppNavigation({
  active,
  onNavigate,
  mobile = false,
}: {
  active: AppSection;
  onNavigate: (section: AppSection) => void;
  mobile?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <nav
      className={mobile ? 'mobile-nav' : 'main-nav'}
      aria-label={mobile ? t('Mobile navigation') : t('Main navigation')}
    >
      {sections
        .filter((section) => mobile || section.id !== 'profile')
        .map((section) => {
          const Icon = section.icon;
          return (
            <button
              key={section.id}
              aria-current={active === section.id ? 'page' : undefined}
              onClick={() => onNavigate(section.id)}
            >
              {mobile && <Icon size={21} aria-hidden="true" />}
              {t(mobile ? section.mobileLabel : section.label)}
            </button>
          );
        })}
    </nav>
  );
}
