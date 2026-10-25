import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, Eye, Palette, ShieldCheck, UserRound } from 'lucide-react';
import type { AccountProfile } from '@aaspaas/contracts';
import { ThemeSelector } from './ThemeSelector';
export function AccountSettings({
  user,
  onProfile,
  onBack,
}: {
  user: AccountProfile;
  onProfile: () => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="account-settings" aria-labelledby="settings-title">
      <button className="text-button" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to people
      </button>
      <span className="eyebrow">Your Aaspaas account</span>
      <h1 id="settings-title" ref={heading} tabIndex={-1}>
        Settings
      </h1>
      <p className="settings-intro">Choose how Aaspaas looks and how people find you.</p>
      <section className="settings-card" aria-labelledby="appearance-title">
        <div className="settings-row appearance-settings-row">
          <span className="settings-icon">
            <Palette size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="appearance-title">Appearance</h2>
            <p>Light, dark, or match your device.</p>
          </div>
          <ThemeSelector />
        </div>
      </section>
      <section className="settings-card" aria-labelledby="visibility-settings-title">
        <div className="settings-row">
          <span className="settings-icon">
            <Eye size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="visibility-settings-title">People discovery</h2>
            <p>
              {user.discoverable
                ? 'On · Other opted-in adults can find your profile.'
                : 'Off · Your profile is hidden from People nearby.'}
            </p>
          </div>
        </div>
        <p className="settings-description">
          Manage visibility, shared interests and optional connection preferences in your profile.
          Chat opens after a request is accepted.
        </p>
        <button className="text-button" onClick={onProfile}>
          Manage profile & preferences
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </section>
      <section className="settings-card" aria-labelledby="account-details-title">
        <div className="settings-row">
          <span className="settings-icon">
            <UserRound size={20} aria-hidden="true" />
          </span>
          <div>
            <h2 id="account-details-title">Your account</h2>
            <p>{user.email}</p>
          </div>
        </div>
        <p className="settings-description">
          <ShieldCheck size={15} aria-hidden="true" />
          Your email and full birthday stay private. You sign in with Google.
        </p>
      </section>
    </section>
  );
}
