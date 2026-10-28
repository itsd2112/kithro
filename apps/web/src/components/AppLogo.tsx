import { useTranslation } from '../i18n';
import wordmark from '../assets/aaspaas-wordmark.webp';
import kithroPreview from '../assets/kithro-logo-preview.png';

import { isKithroLogoPreview } from '../lib/logo-preview';

export function AppLogo() {
  const { t } = useTranslation();
  const preview = isKithroLogoPreview();

  return (
    <>
      <svg
        className="logo-color-definitions"
        aria-hidden="true"
        focusable="false"
        width="0"
        height="0"
      >
        <defs>
          <filter
            id="aaspaas-dark-wordmark"
            colorInterpolationFilters="sRGB"
            x="0"
            y="0"
            width="100%"
            height="100%"
          >
            {/* Separate the orange accent from the purple lettering using its red-dominant colour.
              Both layers keep the source alpha, preserving the original shapes and transparent edges. */}
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 -1 -1 0 -0.7"
              result="accentMask"
            />
            <feFlood floodColor="#FAF9F6" result="warmWhite" />
            <feComposite in="warmWhite" in2="SourceAlpha" operator="in" result="lightWordmark" />
            <feComposite in="lightWordmark" in2="accentMask" operator="out" result="lettering" />
            <feComposite
              in="SourceGraphic"
              in2="accentMask"
              operator="in"
              result="originalAccent"
            />
            <feComposite in="lettering" in2="originalAccent" operator="arithmetic" k2="1" k3="1" />
          </filter>
        </defs>
      </svg>
      <img
        className={`app-wordmark${preview ? ' kithro-logo-preview' : ''}`}
        src={preview ? kithroPreview : wordmark}
        width="160"
        height="54"
        alt={preview ? 'Kithro' : t('Aaspaas')}
      />
    </>
  );
}
