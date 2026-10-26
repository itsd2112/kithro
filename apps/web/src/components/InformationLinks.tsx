import { useTranslation } from '../i18n';
export const supportEmail = 'aaspaas.hello@gmail.com';
export const operatorName = 'Deepak Kumar';
export function InformationLinks() {
  const { t } = useTranslation();
  return (
    <nav className="information-links" aria-label={t('Help and policies')}>
      <a href="/help" target="_blank" rel="noopener noreferrer">
        {t('Help & contact')}
      </a>
      <a href="/privacy" target="_blank" rel="noopener noreferrer">
        {t('Privacy')}
      </a>
      <a href="/terms" target="_blank" rel="noopener noreferrer">
        {t('Participation terms')}
      </a>
      <a href="/community-guidelines" target="_blank" rel="noopener noreferrer">
        {t('Community guidelines')}
      </a>
    </nav>
  );
}
