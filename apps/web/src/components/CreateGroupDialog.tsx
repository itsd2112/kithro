import { useTranslation } from '../i18n';
import { useDialog } from '../hooks/use-dialog';
import { useRef, useState, type FormEvent } from 'react';
import { X, Plus } from 'lucide-react';
import {
  createGroupInputSchema,
  interestSchema,
  type AccountProfile,
  type CommunityGroup,
  type Interest,
} from '@aaspaas/contracts';
import { createGroup } from '../lib/groups';
import { LocationFields, FieldError, focusFirstError, type FieldErrors } from './FormFields';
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
  const { t } = useTranslation();

  const dialog = useRef<HTMLDialogElement>(null);
  const [requestId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [interest, setInterest] = useState<Interest>(user.interests[0] ?? 'Study');
  const [locality, setLocality] = useState(user.locality ?? '');
  const [district, setDistrict] = useState(user.district ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<FieldErrors>({});
  function clear(field: string) {
    setFields((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setError('');
  }
  useDialog(dialog);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const parsed = createGroupInputSchema.safeParse({
      requestId,
      name,
      description: description.replace(/\s+/g, ' ').trim(),
      interest,
      locality,
      district,
    });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        next[key] =
          (
            {
              name: 'Add a group name (3–80 characters).',
              description: 'Describe what you’ll do together (10–300 characters).',
              locality: 'Choose or enter your town/village (2–100 characters).',
              district: 'Choose or enter your district (2–100 characters).',
              interest: 'Choose an interest.',
            } as FieldErrors
          )[key] ?? 'Please check this field.';
      }
      setFields(next);
      focusFirstError(event.currentTarget);
      return;
    }
    setFields({});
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
        aria-label={t('Close create group')}
        disabled={busy}
        onClick={onClose}
      >
        <X size={20} />
      </button>
      <span className="eyebrow">{t('A shared interest. A fresh start.')}</span>
      <h2 id="create-title">{t('Create a group.')}</h2>
      <p>
        {t(
          'You’ll be its first member. Groups are public, so people nearby can find and join them.',
        )}
      </p>
      <form onSubmit={submit} noValidate aria-busy={busy}>
        <fieldset disabled={busy}>
          <legend className="sr-only">{t('Group details')}</legend>
          <label className="form-label" htmlFor="group-name">
            {t('Group name')}
          </label>
          <input
            id="group-name"
            data-initial-focus
            name="name"
            aria-invalid={Boolean(fields.name)}
            aria-describedby="group-name-error"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clear('name');
            }}
            required
            minLength={3}
            maxLength={80}
            placeholder={t('e.g. Dhampur Morning Walkers')}
          />
          <FieldError id="group-name-error" message={fields.name} />
          <label className="form-label" htmlFor="group-purpose">
            {t('What will you do together?')}
          </label>
          <textarea
            id="group-purpose"
            name="description"
            aria-invalid={Boolean(fields.description)}
            aria-describedby="group-purpose-hint group-purpose-error"
            rows={3}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clear('description');
            }}
            required
            minLength={10}
            maxLength={300}
            placeholder={t('A short purpose helps the right people join.')}
          />
          <div className="purpose-helper" id="group-purpose-hint">
            <span>{t('Be clear about what members will do.')}</span>
            <span>{description.length}/300</span>
          </div>
          <FieldError id="group-purpose-error" message={fields.description} />
          <label className="form-label" htmlFor="group-interest">
            {t('Interest')}
          </label>
          <select
            id="group-interest"
            value={interest}
            onChange={(event) => setInterest(event.target.value as Interest)}
          >
            {interestSchema.options.map((value) => (
              <option key={value} value={value}>
                {value === 'Study' ? t('Study & exams') : t(value)}
              </option>
            ))}
          </select>
          <LocationFields
            prefix="group"
            locality={locality}
            district={district}
            onLocality={(v) => {
              setLocality(v);
              clear('locality');
            }}
            onDistrict={(v) => {
              setDistrict(v);
              clear('district');
            }}
            errors={fields}
          />
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {t(error)}
          </p>
        )}
        <button type="submit" className="primary-button onboarding-submit" disabled={busy}>
          {busy ? t('Creating…') : t('Create group')}
          <Plus size={16} aria-hidden="true" />
        </button>
      </form>
    </dialog>
  );
}
