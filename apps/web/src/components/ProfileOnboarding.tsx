import { useRef, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  LogOut,
  Check,
  ChevronDown,
  BookOpen,
  Dumbbell,
  Trophy,
  Lightbulb,
  Sprout,
  ShieldCheck,
} from 'lucide-react';
import {
  interestSchema,
  specificInterestCatalog,
  type SpecificInterest,
  ageInYears,
  profileInputSchema,
  type AccountProfile,
  type Interest,
  type Gender,
  type ConnectionPreference,
  type SessionResponse,
} from '@aaspaas/contracts';
import { SpecificInterestPicker } from './SpecificInterestPicker';
import { saveProfile } from '../lib/auth';
import {
  BirthDateField,
  FieldError,
  LocationFields,
  focusFirstError,
  type FieldErrors,
} from './FormFields';
type Props = {
  user: AccountProfile;
  csrfToken: string;
  onSaved: (session: SessionResponse) => void;
  onSignOut: () => Promise<void>;
  onBack: () => void;
};
const interestDetails = {
  Study: { label: 'Study & exams', hint: 'SSC, banking, school', icon: BookOpen },
  Fitness: { label: 'Fitness', hint: 'Gym, walks, exercise', icon: Dumbbell },
  Sports: { label: 'Sports', hint: 'Cricket, football, games', icon: Trophy },
  Learning: { label: 'Learn a skill', hint: 'English, coding, music', icon: Lightbulb },
  Hobbies: { label: 'Hobbies', hint: 'Reading, art, gardening', icon: Sprout },
};
export function ProfileOnboarding({ user, csrfToken, onSaved, onSignOut, onBack }: Props) {
  const [displayName, setDisplayName] = useState(user.displayName),
    [locality, setLocality] = useState(user.locality ?? ''),
    [district, setDistrict] = useState(user.district ?? '');
  const [birthDate, setBirthDate] = useState(user.birthDate ?? ''),
    [gender, setGender] = useState<Gender | ''>(user.gender ?? ''),
    [connectionPreference, setConnectionPreference] = useState<ConnectionPreference | ''>(
      user.connectionPreference ?? '',
    );
  const [interests, setInterests] = useState<Interest[]>(user.interests),
    [discoverable, setDiscoverable] = useState(user.discoverable),
    [connectionPurpose, setConnectionPurpose] = useState(user.connectionPurpose);
  const [specificInterests, setSpecificInterests] = useState<SpecificInterest[]>(
    user.specificInterests,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [fields, setFields] = useState<FieldErrors>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const age = ageInYears(birthDate),
    isAdult = age !== null && age >= 18;
  useEffect(() => {
    heading.current?.focus();
  }, []);
  function clear(field: string) {
    setFields((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setError('');
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');
    const result = profileInputSchema.safeParse({
      displayName,
      locality,
      district,
      interests,
      specificInterests,
      birthDate: birthDate || null,
      gender: gender || null,
      connectionPreference: isAdult ? connectionPreference || null : null,
      discoverable: isAdult && discoverable,
      connectionPurpose: connectionPurpose.replace(/\s+/g, ' ').trim(),
    });
    const next: FieldErrors = {};
    if (!result.success)
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);
        next[key] =
          (
            {
              displayName: 'Enter your name (2–80 characters).',
              locality: 'Enter your town or village (2–100 characters).',
              district: 'Choose or enter your district (2–100 characters).',
              interests: 'Choose at least one interest.',
              specificInterests:
                'Choose up to 10 specific interests from your selected categories.',
              birthDate: 'Choose a complete, valid birthday in the past.',
              connectionPurpose: 'Keep your purpose under 160 characters, without < or >.',
            } as FieldErrors
          )[key] ?? 'Please check this field.';
      }
    if (isAdult && discoverable && connectionPurpose.replace(/\s+/g, ' ').trim().length < 10)
      next.connectionPurpose = 'Tell people what you want to do together (at least 10 characters).';
    setFields(next);
    if (Object.keys(next).length) {
      focusFirstError(form);
      return;
    }
    if (!result.success) return;
    setBusy(true);
    try {
      onSaved(await saveProfile(result.data, csrfToken));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="onboarding profile-form" aria-labelledby="onboarding-title">
      {user.onboarded && (
        <button className="text-button" onClick={onBack}>
          <ArrowLeft size={16} />
          Back to people
        </button>
      )}
      <span className="eyebrow">{user.onboarded ? 'Your profile' : 'Welcome to Aaspaas'}</span>
      <h1 id="onboarding-title" ref={heading} tabIndex={-1}>
        {user.onboarded ? 'A little about you.' : 'Let’s set up your profile.'}
      </h1>
      <p className="onboarding-intro">
        Your name, your area and what you enjoy. That’s enough to get started.
      </p>
      <form onSubmit={submit} noValidate aria-busy={busy}>
        <fieldset disabled={busy}>
          <legend className="sr-only">Your profile</legend>
          <section className="form-section" aria-labelledby="basics-title">
            <div className="form-section-heading">
              <span className="section-number">1</span>
              <div>
                <h2 id="basics-title">Your details</h2>
                <p>These details are needed to get started.</p>
              </div>
            </div>
            <label className="form-label" htmlFor="display-name">
              Your name <span className="label-translation">आपका नाम</span>
            </label>
            <input
              id="display-name"
              name="displayName"
              autoComplete="name"
              enterKeyHint="next"
              maxLength={80}
              value={displayName}
              aria-required="true"
              aria-invalid={Boolean(fields.displayName)}
              aria-describedby={fields.displayName ? 'display-name-error' : undefined}
              onChange={(e) => {
                setDisplayName(e.target.value);
                clear('displayName');
              }}
            />
            <FieldError id="display-name-error" message={fields.displayName} />
            <LocationFields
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
            <p className="field-hint">
              <ShieldCheck size={14} />
              Town or village only. No home address or live location.
            </p>
          </section>
          <fieldset
            className="interest-picker form-section"
            aria-describedby="interests-hint interests-error"
          >
            <legend>2 · What are you interested in?</legend>
            <p id="interests-hint">Choose one or more. Selected interests show a tick.</p>
            <div className="interest-tiles">
              {interestSchema.options.map((item) => {
                const info = interestDetails[item],
                  Icon = info.icon,
                  selected = interests.includes(item);
                return (
                  <label
                    key={item}
                    className={`interest-choice interest-tile ${selected ? 'is-selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      name="interests"
                      value={item}
                      checked={selected}
                      aria-invalid={Boolean(fields.interests)}
                      onChange={(e) => {
                        setInterests((previous) =>
                          e.target.checked
                            ? [...previous, item]
                            : previous.filter((v) => v !== item),
                        );
                        if (!e.target.checked)
                          setSpecificInterests((previous) =>
                            previous.filter(
                              (id) =>
                                specificInterestCatalog.find((topic) => topic.id === id)!
                                  .category !== item,
                            ),
                          );
                        clear('interests');
                        clear('specificInterests');
                      }}
                    />
                    <Icon size={20} aria-hidden="true" />
                    <span>
                      <strong>{info.label}</strong>
                      <small>{info.hint}</small>
                    </span>
                    <Check className="interest-tick" size={17} aria-hidden="true" />
                  </label>
                );
              })}
            </div>
            <FieldError id="interests-error" message={fields.interests} />
            <SpecificInterestPicker
              categories={interests}
              selected={specificInterests}
              onChange={(value) => {
                setSpecificInterests(value);
                clear('specificInterests');
              }}
              error={fields.specificInterests}
            />
          </fieldset>
          <details
            className="connection-options"
            open={user.discoverable || Boolean(user.birthDate) || undefined}
          >
            <summary>
              <span>
                <strong>3 · Connect with people nearby</strong>
                <small>Optional · 18+ · You choose whether to appear</small>
              </span>
              <ChevronDown size={18} />
            </summary>
            <div className="connection-options-body">
              <p className="field-hint">
                Want to send connection requests and chat? Add your birthday, then choose to appear
                in People nearby. You can skip this and use groups.
              </p>
              <BirthDateField
                value={birthDate}
                error={fields.birthDate}
                onChange={(value) => {
                  setBirthDate(value);
                  if ((ageInYears(value) ?? -1) < 18) setDiscoverable(false);
                  clear('birthDate');
                }}
              />
              <p className="field-hint" id="birth-date-hint">
                {age === null
                  ? 'Your full birthday stays private.'
                  : `${age} years old · Full birthday stays private.`}
              </p>
              <label className="form-label" htmlFor="gender">
                Gender <span className="optional-label">Optional</span>
              </label>
              <select
                id="gender"
                name="gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender | '')}
              >
                <option value="">Choose or skip</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="non_binary">Non-binary</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
              {isAdult ? (
                <>
                  <label className="visibility-choice">
                    <input
                      type="checkbox"
                      aria-label="Let people with shared interests find me"
                      checked={discoverable}
                      onChange={(e) => setDiscoverable(e.target.checked)}
                    />
                    <span>
                      <strong>Let people with shared interests find me</strong>
                      <small>You can turn this off anytime.</small>
                    </span>
                  </label>
                  <p className="field-hint">
                    Other opted-in adults can see your name, age, optional gender, area, interests
                    and purpose. Email and birthday stay private. Existing accepted connections stay
                    when you turn this off.
                  </p>
                  {discoverable && (
                    <div className="discovery-extra">
                      <label className="form-label" htmlFor="connection-purpose">
                        What would you like to do together?
                      </label>
                      <textarea
                        id="connection-purpose"
                        rows={3}
                        maxLength={160}
                        value={connectionPurpose}
                        placeholder="e.g. Practise SSC questions together in the evening."
                        aria-required="true"
                        aria-invalid={Boolean(fields.connectionPurpose)}
                        aria-describedby="purpose-hint purpose-error"
                        onChange={(e) => {
                          setConnectionPurpose(e.target.value);
                          clear('connectionPurpose');
                        }}
                      />
                      <div className="purpose-helper">
                        <span id="purpose-hint">A short, clear purpose helps people connect.</span>
                        <span>{connectionPurpose.length}/160</span>
                      </div>
                      <FieldError id="purpose-error" message={fields.connectionPurpose} />
                      <label className="form-label" htmlFor="connection-preference">
                        Who would you like to connect with?{' '}
                        <span className="optional-label">Optional</span>
                      </label>
                      <select
                        id="connection-preference"
                        value={connectionPreference}
                        onChange={(e) =>
                          setConnectionPreference(e.target.value as ConnectionPreference | '')
                        }
                      >
                        <option value="">No preference</option>
                        <option value="any">Any gender</option>
                        <option value="female">Women</option>
                        <option value="male">Men</option>
                        <option value="non_binary">Non-binary people</option>
                      </select>
                      <p className="field-hint">
                        Your preference stays private. Both people’s preferences apply. Chat opens
                        only after the request is accepted.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <p className="eligibility-hint">
                  {birthDate && age !== null
                    ? 'People discovery and private chat start at 18. You can still join groups.'
                    : 'Add a complete birthday showing you are 18+ to turn on people discovery.'}
                </p>
              )}
            </div>
          </details>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {Object.keys(fields).length > 0 && (
          <p className="sr-only" role="alert">
            Please check the highlighted fields.
          </p>
        )}
        <div className="form-save-bar">
          <p>
            {isAdult && discoverable
              ? 'Your profile will appear in People nearby.'
              : 'People discovery is off. You can enable it later.'}
          </p>
          <button className="primary-button onboarding-submit" type="submit" disabled={busy}>
            {busy ? 'Saving…' : user.onboarded ? 'Save changes' : 'Save & continue'}
            <ArrowRight size={17} />
          </button>
        </div>
      </form>
      <div className="account-note">
        <span>Signed in as {user.email}</span>
        <button
          className="text-button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await onSignOut();
            } catch {
              setError('Could not sign out. Please try again.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </section>
  );
}
