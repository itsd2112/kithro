import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from './i18n';
import { informationPageId } from './lib/information-route';
import { isKithroLogoPreview } from './lib/logo-preview';
const App = lazy(() => import('./App').then((module) => ({ default: module.App })));
const InformationPage = lazy(() =>
  import('./components/InformationPage').then((module) => ({ default: module.InformationPage })),
);
const page = informationPageId(window.location.pathname);
const icon = document.querySelector<HTMLLinkElement>('link[rel=icon]');
if (icon && isKithroLogoPreview()) icon.href = '/kithro-icon-matching.png';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');

createRoot(root).render(
  <StrictMode>
    <LanguageProvider>
      <Suspense
        fallback={
          <div className="boot-loading" role="status">
            {isKithroLogoPreview() ? 'Kithro…' : 'Aaspaas…'}
          </div>
        }
      >
        {page ? <InformationPage page={page} /> : <App />}
      </Suspense>
    </LanguageProvider>
  </StrictMode>,
);
