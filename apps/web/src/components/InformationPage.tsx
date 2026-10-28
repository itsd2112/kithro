import { useEffect } from 'react';
import { AppLogo } from './AppLogo';
import { currentLogoPreviewSuffix, isKithroLogoPreview } from '../lib/logo-preview';
import { LanguageSelector } from './LanguageSelector';
import { useAppearance } from './ThemeSelector';
import { useTranslation } from '../i18n';
import { informationPages, type InformationPageId } from '../data/information';
import { InformationLinks, operatorName, supportEmail } from './InformationLinks';
export function InformationPage({ page }: { page: InformationPageId }) {
  const { language, t } = useTranslation();
  useAppearance();
  const content = informationPages[page];
  const index = language === 'hi' ? 1 : 0;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.title = `${content.title[index]} · ${isKithroLogoPreview() ? 'Kithro' : 'Aaspaas'}`;
    });
    document.getElementById('information-title')?.focus();
    return () => cancelAnimationFrame(frame);
  }, [content, index]);
  return (
    <div className="information-page">
      <header className="information-header">
        <a
          href={`/${currentLogoPreviewSuffix()}`}
          aria-label={isKithroLogoPreview() ? t('Kithro home') : t('Aaspaas home')}
        >
          <AppLogo />
        </a>
        <LanguageSelector compact />
      </header>
      <main>
        <a className="text-button" href={`/${currentLogoPreviewSuffix()}`}>
          {t('Back to Aaspaas')}
        </a>
        <h1 id="information-title" tabIndex={-1}>
          {content.title[index]}
        </h1>
        {page !== 'help' && (
          <aside className="policy-preview" role="note">
            <strong>{t('Policy preview')}</strong>
            <p>
              {t(
                'For review before public launch. Final retention and grievance procedures are still being completed. These pages are not yet effective terms.',
              )}
            </p>
            <p>{t('Last updated: 27 October 2026')}</p>
          </aside>
        )}
        <section className="support-contact" aria-label={t('Contact Aaspaas Support')}>
          <strong>Aaspaas Support</strong>
          <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
          <p>{t('Operated personally by {name}.', { name: operatorName })}</p>
        </section>
        {content.sections.map((section) => (
          <section className="information-section" key={section.title[0]}>
            <h2>{section.title[index]}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph[0]}>{paragraph[index]}</p>
            ))}
          </section>
        ))}
      </main>
      <footer>
        <InformationLinks />
      </footer>
    </div>
  );
}
