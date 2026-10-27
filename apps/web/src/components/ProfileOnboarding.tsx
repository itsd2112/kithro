import { useTranslation } from '../i18n';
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
  Sparkles,
  PartyPopper,
  ShieldCheck,
  UserRound,
  Users,
  Pencil,
} from 'lucide-react';
import {
  interestSchema,
  specificInterestCatalog,
  type SpecificInterest,
  ageInYears,
  pilotProfileInputSchema,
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
  'Beauty & grooming': {
    label: 'Beauty & grooming',
    hint: 'Makeup, mehendi, salon care',
    icon: Sparkles,
  },
  'Weddings & celebrations': {
    label: 'Weddings & celebrations',
    hint: 'Planning, photos, decoration',
    icon: PartyPopper,
  },
};
export function ProfileOnboarding({ user, csrfToken, onSaved, onSignOut, onBack }: Props) {
  const { t } = useTranslation();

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
  type Section = 'basics' | 'interests' | 'connections';
  const [editing, setEditing] = useState<Section | null>(null);
  const dirty =
    JSON.stringify([
      displayName,
      locality,
      district,
      birthDate,
      gender,
      connectionPreference,
      [...interests].sort(),
      [...specificInterests].sort(),
      discoverable,
      connectionPurpose,
    ]) !==
    JSON.stringify([
      user.displayName,
      user.locality ?? '',
      user.district ?? '',
      user.birthDate ?? '',
      user.gender ?? '',
      user.connectionPreference ?? '',
      [...user.interests].sort(),
      [...user.specificInterests].sort(),
      user.discoverable,
      user.connectionPurpose,
    ]);
  function resetDraft(profile: AccountProfile = user) {
    setDisplayName(profile.displayName);
    setLocality(profile.locality ?? '');
    setDistrict(profile.district ?? '');
    setBirthDate(profile.birthDate ?? '');
    setGender(profile.gender ?? '');
    setConnectionPreference(profile.connectionPreference ?? '');
    setInterests(profile.interests);
    setSpecificInterests(profile.specificInterests);
    setDiscoverable(profile.discoverable);
    setConnectionPurpose(profile.connectionPurpose);
    setFields({});
    setError('');
  }
  function cancelEditing() {
    resetDraft();
    setEditing(null);
    requestAnimationFrame(() => document.getElementById(`profile-${editing}-toggle`)?.focus());
  }
  function sectionCard(section: Section) {
    const Icon = section === 'basics' ? UserRound : section === 'interests' ? BookOpen : Users;
    const active = editing === section;
    return (
      <div className={`profile-section-card${active ? ' is-editing' : ''}`}>
        <div className="profile-section-icon">
          <Icon size={20} aria-hidden="true" />
        </div>
        <div className="profile-section-summary">
          <h2>
            {section === 'basics'
              ? t('Basic details')
              : section === 'interests'
                ? t('Your interests')
                : t('Connections')}
          </h2>
          {section === 'basics' ? (
            <>
              <p>{user.displayName}</p>
              <small>
                {[user.locality, user.district]
                  .filter(Boolean)
                  .map((name) => t(name!))
                  .join(' · ')}
                {user.age !== null ? ` · ${t('{age} years old', { age: user.age })}` : ''}
              </small>
            </>
          ) : section === 'interests' ? (
            <>
              <div className="profile-interest-summary">
                {user.interests.map((id) => (
                  <span key={id}>{t(interestDetails[id].label)}</span>
                ))}
              </div>
              {user.specificInterests.length > 0 && (
                <small>
                  {user.specificInterests
                    .slice(0, 3)
                    .map((id) => t(specificInterestCatalog.find((item) => item.id === id)!.label))
                    .join(' · ')}
                  {user.specificInterests.length > 3
                    ? ` +${user.specificInterests.length - 3}`
                    : ''}
                </small>
              )}
            </>
          ) : (
            <>
              <p>
                <span className={`profile-visibility-status${user.discoverable ? ' is-on' : ''}`}>
                  {user.discoverable ? t('Discovery on') : t('Discovery off')}
                </span>
              </p>
              <small>
                {user.discoverable
                  ? user.connectionPurpose
                  : t('Your profile is hidden from People nearby.')}
              </small>
            </>
          )}
        </div>
        <button
          type="button"
          id={`profile-${section}-toggle`}
          className="profile-section-edit"
          aria-expanded={active}
          aria-controls={active ? `profile-${section}-editor` : undefined}
          disabled={busy || Boolean(dirty && !active)}
          onClick={() => {
            if (active) cancelEditing();
            else {
              setEditing(section);
              setError('');
              setFields({});
            }
          }}
        >
          {active
            ? t('Cancel')
            : section === 'interests'
              ? t('Edit interests')
              : section === 'connections'
                ? t('Manage')
                : t('Edit')}
          <Pencil size={13} aria-hidden="true" />
        </button>
      </div>
    );
  }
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
    const result = pilotProfileInputSchema.safeParse({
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
              birthDate:
                'Aaspaas is currently for people aged 18 or older. Enter your date of birth.',
              connectionPurpose: 'Keep your purpose under 160 characters, without < or >.',
            } as FieldErrors
          )[key] ?? 'Please check this field.';
      }
    if (isAdult && discoverable && connectionPurpose.replace(/\s+/g, ' ').trim().length < 10)
      next.connectionPurpose = 'Tell people what you want to do together (at least 10 characters).';
    setFields(next);
    if (Object.keys(next).length) {
      if (user.onboarded) {
        const first = Object.keys(next)[0];
        setEditing(
          first === 'interests' || first === 'specificInterests'
            ? 'interests'
            : first === 'connectionPurpose' ||
                first === 'gender' ||
                first === 'connectionPreference'
              ? 'connections'
              : 'basics',
        );
      }
      focusFirstError(form);
      return;
    }
    if (!result.success) return;
    setBusy(true);
    try {
      const saved = await saveProfile(result.data, csrfToken);
      if (!saved.user) throw new Error('Please sign in again.');
      resetDraft(saved.user);
      setEditing(null);
      onSaved(saved);
      requestAnimationFrame(() => heading.current?.focus());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={`onboarding profile-form${user.onboarded ? ' compact-profile' : ''}`}
      aria-labelledby="onboarding-title"
    >
      {user.onboarded && (
        <button className="text-button" onClick={onBack}>
          <ArrowLeft size={16} />
          {t('Back to people')}
        </button>
      )}
      <span className="eyebrow">
        {user.onboarded ? t('Your profile') : t('Welcome to Aaspaas')}
      </span>
      <h1 id="onboarding-title" ref={heading} tabIndex={-1}>
        {user.onboarded ? t('Your profile') : t('Let’s set up your profile.')}
      </h1>
      <p className="onboarding-intro">
        {user.onboarded
          ? t('A few details. Your interests. Your choice to connect.')
          : t('Aaspaas is currently for people aged 18 or older. Enter your date of birth.')}
      </p>
      <form onSubmit={submit} noValidate aria-busy={busy}>
        <fieldset disabled={busy}>
          <legend className="sr-only">{t('Your profile')}</legend>
          {user.onboarded && sectionCard('basics')}
          {(!user.onboarded || editing === 'basics') && (
            <section
              id="profile-basics-editor"
              className="form-section profile-section-body"
              aria-labelledby="basics-title"
            >
              <div className="form-section-heading">
                {!user.onboarded && <span className="section-number">1</span>}
                <div>
                  <h2 id="basics-title">{t('Your details')}</h2>
                  <p>{t('These details are needed to get started.')}</p>
                </div>
              </div>
              <label className="form-label" htmlFor="display-name">
                {t('Your name ')}
                <span className="label-translation">आपका नाम</span>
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
                {t('Town or village only. No home address or live location.')}
              </p>
              <BirthDateField
                required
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
                  ? t('Your full birthday stays private.')
                  : t('{age} years old · Full birthday stays private.', { age: age! })}
              </p>
            </section>
          )}
          {user.onboarded && sectionCard('interests')}
          {(!user.onboarded || editing === 'interests') && (
            <fieldset
              id="profile-interests-editor"
              className="interest-picker form-section profile-section-body"
              aria-describedby="interests-hint interests-error"
            >
              <legend>
                {user.onboarded ? t('Your interests') : t('2 · What are you interested in?')}
              </legend>
              <p id="interests-hint">{t('Choose one or more. Selected interests show a tick.')}</p>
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
                        <strong>{t(info.label)}</strong>
                        <small>{t(info.hint)}</small>
                      </span>
                      <Check className="interest-tick" size={17} aria-hidden="true" />
                    </label>
                  );
                })}
              </div>
              <FieldError id="interests-error" message={fields.interests} />
              {user.onboarded && (
                <SpecificInterestPicker
                  categories={interests}
                  selected={specificInterests}
                  onChange={(value) => {
                    setSpecificInterests(value);
                    clear('specificInterests');
                  }}
                  error={fields.specificInterests}
                />
              )}
            </fieldset>
          )}
          {user.onboarded && sectionCard('connections')}
          {user.onboarded && editing === 'connections' && (
            <details
              id="profile-connections-editor"
              className="connection-options profile-section-body"
              open={user.onboarded || user.discoverable || undefined}
            >
              <summary>
                <span>
                  <strong>{t('3 · Connect with people nearby')}</strong>
                  <small>{t('Optional · 18+ · You choose whether to appear')}</small>
                </span>
                <ChevronDown size={18} />
              </summary>
              <div className="connection-options-body">
                <p className="field-hint">
                  {t(
                    'Choose to appear in People nearby to send requests and chat. You can keep this off and use groups.',
                  )}
                </p>
                {isAdult ? (
                  <>
                    <label className="visibility-choice">
                      <input
                        type="checkbox"
                        aria-label={t('Let people with shared interests find me')}
                        checked={discoverable}
                        onChange={(e) => setDiscoverable(e.target.checked)}
                      />
                      <span>
                        <strong>{t('Let people with shared interests find me')}</strong>
                        <small>{t('You can turn this off anytime.')}</small>
                      </span>
                    </label>
                    <p className="field-hint">
                      {t(
                        'Other opted-in adults can see your name, age, optional gender, area, interests and purpose. Email and birthday stay private. Existing accepted connections stay when you turn this off.',
                      )}
                    </p>
                    {discoverable && (
                      <div className="discovery-extra">
                        <label className="form-label" htmlFor="gender">
                          {t('Gender ')}
                          <span className="optional-label">{t('Optional')}</span>
                        </label>
                        <select
                          id="gender"
                          name="gender"
                          value={gender}
                          onChange={(e) => setGender(e.target.value as Gender | '')}
                        >
                          <option value="">{t('Choose or skip')}</option>
                          <option value="female">{t('Female')}</option>
                          <option value="male">{t('Male')}</option>
                          <option value="non_binary">{t('Non-binary')}</option>
                          <option value="prefer_not_to_say">{t('Prefer not to say')}</option>
                        </select>

                        <label className="form-label" htmlFor="connection-purpose">
                          {t('What would you like to do together?')}
                        </label>
                        <textarea
                          id="connection-purpose"
                          rows={3}
                          maxLength={160}
                          value={connectionPurpose}
                          placeholder={t('e.g. Practise SSC questions together in the evening.')}
                          aria-required="true"
                          aria-invalid={Boolean(fields.connectionPurpose)}
                          aria-describedby="purpose-hint purpose-error"
                          onChange={(e) => {
                            setConnectionPurpose(e.target.value);
                            clear('connectionPurpose');
                          }}
                        />
                        <div className="purpose-helper">
                          <span id="purpose-hint">
                            {t('A short, clear purpose helps people connect.')}
                          </span>
                          <span>{connectionPurpose.length}/160</span>
                        </div>
                        <FieldError id="purpose-error" message={fields.connectionPurpose} />
                        <label className="form-label" htmlFor="connection-preference">
                          {t('Who would you like to connect with?')}{' '}
                          <span className="optional-label">{t('Optional')}</span>
                        </label>
                        <select
                          id="connection-preference"
                          value={connectionPreference}
                          onChange={(e) =>
                            setConnectionPreference(e.target.value as ConnectionPreference | '')
                          }
                        >
                          <option value="">{t('No preference')}</option>
                          <option value="any">{t('Any gender')}</option>
                          <option value="female">{t('Women')}</option>
                          <option value="male">{t('Men')}</option>
                          <option value="non_binary">{t('Non-binary people')}</option>
                        </select>
                        <p className="field-hint">
                          {t(
                            'Your preference stays private. Both people’s preferences apply. Chat opens only after the request is accepted.',
                          )}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="eligibility-hint">
                    {birthDate && age !== null
                      ? t(
                          'Aaspaas is currently for people aged 18 or older. Enter your date of birth.',
                        )
                      : t(
                          'Add a complete birthday showing you are 18+ to turn on people discovery.',
                        )}
                  </p>
                )}
              </div>
            </details>
          )}
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {t(error)}
          </p>
        )}
        {Object.keys(fields).length > 0 && (
          <p className="sr-only" role="alert">
            {t('Please check the highlighted fields.')}
          </p>
        )}
        {(!user.onboarded || dirty) && (
          <div className="form-save-bar">
            <p>
              {user.onboarded
                ? t('Unsaved changes · Save or cancel before editing another section.')
                : isAdult && discoverable
                  ? t('Your profile will appear in People nearby.')
                  : t('People discovery is off. You can enable it later.')}
            </p>
            <div className="profile-save-actions">
              {user.onboarded && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={cancelEditing}
                >
                  {t('Cancel changes')}
                </button>
              )}
              <button className="primary-button onboarding-submit" type="submit" disabled={busy}>
                {busy ? t('Saving…') : user.onboarded ? t('Save changes') : t('Save & continue')}
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        )}
      </form>
      <div className="account-note">
        <span>
          {t('Signed in as ')}
          {user.email}
        </span>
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
          {t('Sign out')}
        </button>
      </div>
    </section>
  );
}
