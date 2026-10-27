import { useEffect, useRef } from 'react';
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
  const { t, locale } = useTranslation();
  const nav = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = nav.current;
    const light = indicator.current;
    if (!element || !light || mobile) return;
    const measure = () => {
      const selected = element.querySelector<HTMLButtonElement>('[aria-current="page"]');
      light.hidden = !selected;
      if (!selected) return;
      light.style.width = `${selected.offsetWidth}px`;
      light.style.transform = `translateX(${selected.offsetLeft}px)`;
      element.dataset.ready = 'true';
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll('button').forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [active, locale, mobile]);

  return (
    <nav
      ref={nav}
      className={mobile ? 'mobile-nav' : 'main-nav'}
      aria-label={mobile ? t('Mobile navigation') : t('Main navigation')}
    >
      {!mobile && <span ref={indicator} className="navigation-light" aria-hidden="true" hidden />}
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
