import { useRef, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, LogOut, MapPin } from 'lucide-react';
import {
  interestSchema,
  ageInYears,
  indiaCalendarDate,
  profileInputSchema,
  type AccountProfile,
  type Interest,
  type Gender,
  type ConnectionPreference,
  type SessionResponse,
} from '@aaspaas/contracts';
import { saveProfile } from '../lib/auth';

type Props = {
  user: AccountProfile;
  csrfToken: string;
  onSaved: (session: SessionResponse) => void;
  onSignOut: () => Promise<void>;
  onBack: () => void;
};
export function ProfileOnboarding({ user, csrfToken, onSaved, onSignOut, onBack }: Props) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [locality, setLocality] = useState(user.locality ?? '');
  const [district, setDistrict] = useState(user.district ?? '');
  const [birthDate, setBirthDate] = useState(user.birthDate ?? '');
  const [gender, setGender] = useState<Gender | ''>(user.gender ?? '');
  const age = ageInYears(birthDate);
  const isAdult = age !== null && age >= 18;
  const [connectionPreference, setConnectionPreference] = useState<ConnectionPreference | ''>(
    user.connectionPreference ?? '',
  );
  const [interests, setInterests] = useState<Interest[]>(user.interests);
  const [discoverable, setDiscoverable] = useState(user.discoverable);
  const [connectionPurpose, setConnectionPurpose] = useState(user.connectionPurpose);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const result = profileInputSchema.safeParse({
      displayName,
      locality,
      district,
      interests,
      birthDate: birthDate || null,
      gender: gender || null,
      connectionPreference: isAdult ? connectionPreference || null : null,
      discoverable: isAdult && discoverable,
      connectionPurpose,
    });
    if (!result.success) {
      setError(
        'Enter a name, town/village and district (at least 2 characters), choose at least one interest and check any date of birth you entered.',
      );
      return;
    }
    if (isAdult && discoverable && connectionPurpose.trim().length < 10) {
      setError('Add a short purpose of at least 10 characters to enable people discovery.');
      return;
    }
    setBusy(true);
    try {
      onSaved(await saveProfile(result.data, csrfToken));
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not save your profile. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await onSignOut();
    } catch {
      setError('Could not sign out. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="onboarding" aria-labelledby="onboarding-title">
      {user.onboarded && (
        <button className="text-button" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to exploring
        </button>
      )}
      <span className="eyebrow">{user.onboarded ? 'Your corner of Aaspaas' : 'A quick hello'}</span>
      <h1 id="onboarding-title" ref={heading} tabIndex={-1}>
        {user.onboarded ? 'Make yourself at home.' : 'Let’s find your kind of people.'}
      </h1>
      <p className="onboarding-intro">
        Just your name, where you’re from and what you enjoy. Small villages are welcome too.
      </p>
      <form onSubmit={submit}>
        <fieldset disabled={busy} onChange={() => setError('')}>
          <legend className="sr-only">Your profile</legend>
          <label className="form-label" htmlFor="display-name">
            What should we call you?
          </label>
          <input
            id="display-name"
            name="displayName"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          <div className="form-row">
            <div>
              <label className="form-label" htmlFor="locality">
                Your town or village
              </label>
              <input
                id="locality"
                name="locality"
                required
                minLength={2}
                maxLength={100}
                list="nearby-localities"
                placeholder="e.g. Dhampur or your village"
                value={locality}
                onChange={(event) => setLocality(event.target.value)}
              />
              <datalist id="nearby-localities">
                <option value="Dhampur" />
                <option value="Sherkot" />
                <option value="Bijnor" />
                <option value="Meerut" />
                <option value="Moradabad" />
              </datalist>
            </div>
            <div>
              <label className="form-label" htmlFor="district">
                District
              </label>
              <input
                id="district"
                name="district"
                required
                minLength={2}
                maxLength={100}
                list="nearby-districts"
                placeholder="e.g. Bijnor"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
              />
              <datalist id="nearby-districts">
                <option value="Bijnor" />
                <option value="Meerut" />
                <option value="Moradabad" />
              </datalist>
            </div>
          </div>
          <p className="field-hint">
            <MapPin size={13} aria-hidden="true" />
            Your town or village is enough. No street address needed.
          </p>
          <section className="profile-details" aria-labelledby="personal-details-title">
            <h2 id="personal-details-title">
              A little about you <span>Optional</span>
            </h2>
            <p className="field-hint">
              Your birthday stays private. Age and optional gender appear on your card only when you
              enable people discovery.
            </p>
            <div className="form-row">
              <div>
                <label className="form-label" htmlFor="birth-date">
                  Date of birth (optional)
                </label>
                <input
                  id="birth-date"
                  name="birthDate"
                  type="date"
                  max={indiaCalendarDate()}
                  value={birthDate}
                  onChange={(event) => {
                    setBirthDate(event.target.value);
                    if ((ageInYears(event.target.value) ?? -1) < 18) setDiscoverable(false);
                  }}
                  aria-describedby="birth-date-hint"
                />
                <p id="birth-date-hint" className="field-hint">
                  {age === null
                    ? 'Your birthday stays private.'
                    : `${age} ${age === 1 ? 'year' : 'years'} old · Birthday stays private.`}
                </p>
              </div>
              <div>
                <label className="form-label" htmlFor="gender">
                  Gender (optional)
                </label>
                <select
                  id="gender"
                  name="gender"
                  value={gender}
                  onChange={(event) => setGender(event.target.value as Gender | '')}
                >
                  <option value="">Choose or skip</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="non_binary">Non-binary</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </div>
            </div>
          </section>
          <div className="connection-preference">
            {isAdult ? (
              <>
                <label className="form-label" htmlFor="connection-preference">
                  Connection preference <span className="optional-label">18+ · Optional</span>
                </label>
                <select
                  id="connection-preference"
                  value={connectionPreference}
                  onChange={(event) =>
                    setConnectionPreference(event.target.value as ConnectionPreference | '')
                  }
                  aria-describedby="preference-hint"
                >
                  <option value="">Choose or skip</option>
                  <option value="any">Any gender</option>
                  <option value="female">Women</option>
                  <option value="male">Men</option>
                  <option value="non_binary">Non-binary people</option>
                </select>
                <p id="preference-hint" className="field-hint">
                  Used alongside shared interests and the other person’s preference. This preference
                  stays private. Chat opens after acceptance.
                </p>
              </>
            ) : (
              <p className="field-hint">
                Optional connection preferences are available to adults (18+) who add a date of
                birth.
              </p>
            )}
          </div>
          <section className="discovery-settings" aria-labelledby="visibility-title">
            <h2 id="visibility-title">
              Meet people nearby <span className="optional-label">18+ · Optional</span>
            </h2>
            {isAdult ? (
              <>
                <label className="visibility-choice">
                  <input
                    type="checkbox"
                    checked={discoverable}
                    onChange={(event) => setDiscoverable(event.target.checked)}
                  />{' '}
                  Let people with shared interests find me
                </label>
                <p className="field-hint">
                  When enabled, other opted-in adults can see your name, age, optional gender,
                  town/village, interests and purpose. Your email and birthday stay private. Turn
                  this off anytime to leave discovery; existing accepted connections remain.
                </p>
                <label className="form-label" htmlFor="connection-purpose">
                  What would you like to connect over?
                </label>
                <textarea
                  id="connection-purpose"
                  maxLength={160}
                  minLength={discoverable ? 10 : undefined}
                  required={discoverable}
                  rows={3}
                  placeholder="e.g. Looking for an SSC study partner for evening practice."
                  value={connectionPurpose}
                  onChange={(event) => setConnectionPurpose(event.target.value)}
                />
                <p className="field-hint">
                  {connectionPurpose.length}/160 · A specific purpose makes saying hello easier.
                </p>
              </>
            ) : (
              <p className="field-hint">
                Add a date of birth showing you are 18+ to opt in. You can still explore and join
                groups.
              </p>
            )}
          </section>
          <fieldset className="interest-picker">
            <legend>What brings you here?</legend>
            <p>Choose one or more. You can change these later.</p>
            <div>
              {interestSchema.options.map((item) => (
                <label
                  key={item}
                  className={`interest-choice ${interests.includes(item) ? 'is-selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={interests.includes(item)}
                    onChange={(event) =>
                      setInterests((previous) =>
                        event.target.checked
                          ? [...previous, item]
                          : previous.filter((value) => value !== item),
                      )
                    }
                  />
                  <span>{item === 'Study' ? 'Study & exams' : item}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary-button onboarding-submit" disabled={busy} type="submit">
          {busy ? 'Saving…' : user.onboarded ? 'Save changes' : 'Save & explore'}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
      <div className="account-note">
        <span>Signed in as {user.email}</span>
        <button className="text-button" onClick={signOut} disabled={busy}>
          <LogOut size={14} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </section>
  );
}
