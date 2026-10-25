import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Users, MapPin, Check, MessageCircle } from 'lucide-react';
import type { CommunityGroup } from '@aaspaas/contracts';
import { changeMembership } from '../lib/groups';
export function LiveGroupDetail({
  group,
  csrfToken,
  onClose,
  onSignIn,
  onUpdated,
}: {
  group: CommunityGroup;
  csrfToken: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onUpdated: (group: CommunityGroup) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [group.id]);
  async function membership(join: boolean) {
    if (!csrfToken) {
      onSignIn();
      return;
    }
    setBusy(true);
    setError('');
    try {
      onUpdated(await changeMembership(group.id, join, csrfToken));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not update membership.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="live-group" aria-labelledby="live-group-title">
      <button className="text-button" onClick={onClose}>
        <ArrowLeft size={17} aria-hidden="true" />
        Back to groups
      </button>
      <span className="eyebrow">{group.interest} community</span>
      <h1 id="live-group-title" ref={heading} tabIndex={-1}>
        {group.name}
      </h1>
      <div className="live-group-meta">
        <span>
          <MapPin size={15} aria-hidden="true" />
          {group.locality}, {group.district}
        </span>
        <span>
          <Users size={15} aria-hidden="true" />
          {group.members} {group.members === 1 ? 'member' : 'members'}
        </span>
      </div>
      <p className="live-group-description">{group.description}</p>
      <div className="membership-actions">
        {group.membership ? (
          <>
            <span className="membership-badge">
              <Check size={15} aria-hidden="true" />
              {group.membership === 'owner' ? 'You created this group' : 'You’re a member'}
            </span>
            {group.membership === 'member' && (
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => void membership(false)}
              >
                {busy ? 'Updating…' : 'Leave group'}
              </button>
            )}
          </>
        ) : (
          <button className="primary-button" disabled={busy} onClick={() => void membership(true)}>
            {busy ? 'Joining…' : csrfToken ? 'Join group' : 'Sign in to join'}
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="coming-next">
        <MessageCircle size={22} aria-hidden="true" />
        <div>
          <h2>Good conversations are coming.</h2>
          <p>Your membership is saved. Group messaging and shared plans are the next step.</p>
        </div>
      </div>
    </section>
  );
}
