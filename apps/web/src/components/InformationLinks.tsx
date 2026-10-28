import { useTranslation } from '../i18n';
import { currentLogoPreviewSuffix } from '../lib/logo-preview';
export const supportEmail = 'aaspaas.hello@gmail.com';
export const operatorName = 'Deepak Kumar';
export function InformationLinks() {
  const { t } = useTranslation();
  const previewSuffix = currentLogoPreviewSuffix();
  return (
    <nav className="information-links" aria-label={t('Help and policies')}>
      <a href={`/help${previewSuffix}`} target="_blank" rel="noopener noreferrer">
        {t('Help & contact')}
      </a>
      <a href={`/privacy${previewSuffix}`} target="_blank" rel="noopener noreferrer">
        {t('Privacy')}
      </a>
      <a href={`/terms${previewSuffix}`} target="_blank" rel="noopener noreferrer">
        {t('Participation terms')}
      </a>
      <a href={`/community-guidelines${previewSuffix}`} target="_blank" rel="noopener noreferrer">
        {t('Community guidelines')}
      </a>
    </nav>
  );
}
