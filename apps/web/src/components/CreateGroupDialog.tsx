import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X, Plus } from 'lucide-react';
import {
  createGroupInputSchema,
  interestSchema,
  type AccountProfile,
  type CommunityGroup,
  type Interest,
} from '@aaspaas/contracts';
import { createGroup } from '../lib/groups';
export function CreateGroupDialog({
  user,
  csrfToken,
  onClose,
  onCreated,
}: {
  user: AccountProfile;
  csrfToken: string;
  onClose: () => void;
  onCreated: (group: CommunityGroup) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [requestId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [interest, setInterest] = useState<Interest>(user.interests[0] ?? 'Study');
  const [locality, setLocality] = useState(user.locality ?? '');
  const [district, setDistrict] = useState(user.district ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    const parsed = createGroupInputSchema.safeParse({
      requestId,
      name,
      description,
      interest,
      locality,
      district,
    });
    if (!parsed.success) {
      setError(
        'Add a name (3–80 characters), purpose (10–300 characters), interest, town/village and district.',
      );
      return;
    }
    setBusy(true);
    try {
      onCreated(await createGroup(parsed.data, csrfToken));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not create your group.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="sign-in-dialog create-dialog"
      aria-labelledby="create-title"
      onCancel={(event) => {
        if (busy) event.preventDefault();
        else onClose();
      }}
    >
      <button
        className="icon-button dialog-close"
        aria-label="Close create group"
        disabled={busy}
        onClick={onClose}
      >
        <X size={20} />
      </button>
      <span className="eyebrow">A shared interest. A fresh start.</span>
      <h2 id="create-title">Start your community.</h2>
      <p>You’ll be its first member. Groups are public, so people nearby can find and join them.</p>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend className="sr-only">Group details</legend>
          <label className="form-label" htmlFor="group-name">
            Group name
          </label>
          <input
            id="group-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            minLength={3}
            maxLength={80}
            placeholder="e.g. Dhampur Morning Walkers"
          />
          <label className="form-label" htmlFor="group-purpose">
            What will you do together?
          </label>
          <textarea
            id="group-purpose"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
            minLength={10}
            maxLength={300}
            placeholder="A short purpose helps the right people join."
          />
          <label className="form-label" htmlFor="group-interest">
            Interest
          </label>
          <select
            id="group-interest"
            value={interest}
            onChange={(event) => setInterest(event.target.value as Interest)}
          >
            {interestSchema.options.map((value) => (
              <option key={value} value={value}>
                {value === 'Study' ? 'Study & exams' : value}
              </option>
            ))}
          </select>
          <div className="form-row">
            <div>
              <label className="form-label" htmlFor="group-town">
                Town or village
              </label>
              <input
                id="group-town"
                value={locality}
                onChange={(event) => setLocality(event.target.value)}
                required
                minLength={2}
                maxLength={100}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="group-district">
                District
              </label>
              <input
                id="group-district"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                required
                minLength={2}
                maxLength={100}
              />
            </div>
          </div>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary-button onboarding-submit" disabled={busy}>
          {busy ? 'Creating…' : 'Create group'}
          <Plus size={16} aria-hidden="true" />
        </button>
      </form>
    </dialog>
  );
}
