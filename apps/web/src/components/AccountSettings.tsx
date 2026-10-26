import { InformationLinks } from './InformationLinks';
import { LanguageSelector } from './LanguageSelector';
import { useTranslation } from '../i18n';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, Palette, ShieldCheck, UserRound } from 'lucide-react';
import type { AccountProfile } from '@aaspaas/contracts';
import { moderationAccess } from '../lib/moderation';
const ModerationPanel = lazy(() =>
  import('./ModerationPanel').then((m) => ({ default: m.ModerationPanel })),
);
import { ThemeSelector } from './ThemeSelector';
export function AccountSettings({
  user,
  csrfToken,
  onProfile,
  onBack,
  onDeleted,
}: {
  user: AccountProfile;
  csrfToken: string | null;
  onProfile: () => void;
  onBack: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [canModerate, setCanModerate] = useState(false),
    [moderationOpen, setModerationOpen] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    void moderationAccess(c.signal)
      .then((value) => {
        if (!c.signal.aborted) setCanModerate(value);
      })
      .catch(() => {
        /* API authorization is authoritative; fail closed. */
      });
    return () => c.abort();
  }, [user.id]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="account-settings" aria-labelledby="settings-title">
      <button className="text-button" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        {t('Back to people')}
      </button>
      <span className="eyebrow">{t('Your Aaspaas account')}</span>
      <h1 id="settings-title" ref={heading} tabIndex={-1}>
        {t('Settings')}
      </h1>
      <p className="settings-intro">{t('Choose how Aaspaas looks and how people find you.')}</p>
      <section className="settings-card" aria-labelledby="appearance-title">
        <div className="settings-row appearance-settings-row">
          <span className="settings-icon">
            <Palette size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="appearance-title">{t('Appearance')}</h2>
            <p>{t('Light, dark, or match your device.')}</p>
          </div>
          <ThemeSelector />
        </div>
      </section>
      <section className="settings-card">
        <div className="settings-row">
          <div>
            <h2>{t('Language')}</h2>
            <p>{t('Choose English or Hindi. Your choice is saved on this device.')}</p>
          </div>
          <LanguageSelector />
        </div>
      </section>
      <section className="settings-card" aria-labelledby="visibility-settings-title">
        <div className="settings-row">
          <span className="settings-icon">
            <Eye size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="visibility-settings-title">{t('People discovery')}</h2>
            <p>
              {user.discoverable
                ? t('On · Other opted-in adults can find your profile.')
                : t('Off · Your profile is hidden from People nearby.')}
            </p>
          </div>
        </div>
        <p className="settings-description">
          {t(
            'Manage visibility, shared interests and optional connection preferences in your profile. Chat opens after a request is accepted.',
          )}
        </p>
        <button className="text-button" onClick={onProfile}>
          {t('Manage profile & preferences')}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </section>
      <section className="settings-card" aria-labelledby="account-details-title">
        <div className="settings-row">
          <span className="settings-icon">
            <UserRound size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="account-details-title">{t('Your account')}</h2>
            <p>{user.email}</p>
          </div>
        </div>
        <p className="settings-description">
          <ShieldCheck size={15} aria-hidden="true" />
          {t('Your email and full birthday stay private. You sign in with Google.')}
        </p>
      </section>
      {canModerate && csrfToken && (
        <section className="settings-card">
          <button
            className="secondary-button"
            aria-expanded={moderationOpen}
            onClick={() => setModerationOpen((v) => !v)}
          >
            {moderationOpen ? t('Close moderation') : t('Moderation reports')}
          </button>
          {moderationOpen && (
            <Suspense fallback={<p>{t('Opening moderation…')}</p>}>
              <ModerationPanel csrfToken={csrfToken} />
            </Suspense>
          )}
        </section>
      )}
      <section className="settings-card" aria-labelledby="delete-settings-title">
        <h2 id="delete-settings-title">{t('Delete account')}</h2>
        <p className="settings-description">
          {t(
            'Permanently remove your Aaspaas account. Review what happens to your groups and messages before confirming.',
          )}
        </p>
        <button
          className="text-button delete-account-link"
          disabled={!csrfToken}
          onClick={() => setDeleteOpen(true)}
        >
          {t('Delete my account')}
        </button>
      </section>
      <section className="settings-card">
        <h2>{t('Help and policies')}</h2>
        <InformationLinks />
      </section>
      {deleteOpen && csrfToken && (
        <DeleteAccountDialog
          csrfToken={csrfToken}
          onClose={() => setDeleteOpen(false)}
          onDeleted={onDeleted}
        />
      )}
    </section>
  );
}
