import { useTranslation } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pin, CalendarDays, Users, Plus, Send } from 'lucide-react';
import type { ExampleGroup } from '../data/example-groups';
import { GroupImage } from './GroupImage';
export function ExampleGroupPreview({
  group,
  onClose,
}: {
  group: ExampleGroup;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  const [tab, setTab] = useState<'Chat' | 'About' | 'Plans'>('Chat');
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  const isStudy = group.interest === 'Study';
  const plan = isStudy ? 'Reasoning practice' : `${t(group.interest)} catch-up`;
  const messages: [string, string, string, string][] = isStudy
    ? [
        ['Rahul', 'R', '9:10 AM', 'Anyone practising reasoning today?'],
        ['Neha', 'N', '9:12 AM', 'Yes! Let’s solve last year’s SSC paper.'],
        ['You', 'Y', '9:14 AM', 'I’m in. Shall we start at 7 pm?'],
        ['Rahul', 'R', '9:15 AM', 'Perfect. I’ll share the questions here.'],
      ]
    : [
        ['Rahul', 'R', '9:10 AM', 'Good to find people nearby with the same interest!'],
        ['Neha', 'N', '9:12 AM', 'Shall we plan something together this week?'],
        ['You', 'Y', '9:14 AM', 'I’m in. Let’s find a time that works.'],
      ];
  return (
    <section className="conversation" aria-labelledby="conversation-title">
      <header className="conversation-header">
        <button className="icon-button" onClick={onClose} aria-label={t('Back to groups')}>
          <ArrowLeft size={21} />
        </button>
        <GroupImage group={group} />
        <div>
          <h1 id="conversation-title" ref={title} tabIndex={-1}>
            {group.name}
          </h1>
          <p>
            {group.members}
            {t(' example members · ')}
            {group.areas[0]}
          </p>
        </div>
      </header>
      <div className="preview-banner">
        <span className="preview-badge">{t('Sample group')}</span>
        {t(' This conversation and plan are examples. Joining and messaging are coming next.')}
      </div>
      <div className="group-tabs" role="tablist" aria-label={t('Group sections')}>
        {(['Chat', 'About', 'Plans'] as const).map((item) => (
          <button
            key={item}
            role="tab"
            id={`tab-${item}`}
            aria-selected={tab === item}
            aria-controls="group-panel"
            tabIndex={tab === item ? 0 : -1}
            onClick={() => setTab(item)}
            onKeyDown={(event) => {
              const items = ['Chat', 'About', 'Plans'] as const;
              if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const index =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? 2
                    : (items.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
              setTab(items[index] ?? 'Chat');
              document.getElementById(`tab-${items[index]}`)?.focus();
            }}
          >
            {t(item)}
          </button>
        ))}
      </div>
      <div id="group-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="group-panel">
        {tab === 'Chat' && (
          <>
            <div className="pinned-note">
              <Pin size={16} aria-hidden="true" />
              <span>
                {isStudy
                  ? t('Today’s topic: Reasoning practice')
                  : t('A little introduction goes a long way.')}
              </span>
            </div>
            <div className="date-divider">
              <span>{t('Example conversation')}</span>
            </div>
            <div className="messages">
              {messages.map(([name, initial, time, text], index) => (
                <div key={index} className={`message ${name === 'You' ? 'message-own' : ''}`}>
                  {name !== 'You' && (
                    <span className={`avatar avatar-${initial.toLowerCase()}`} aria-hidden="true">
                      {initial}
                    </span>
                  )}
                  <div className="message-body">
                    <div className="message-meta">
                      <strong>{name}</strong>
                      <span>{time}</span>
                    </div>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="plan-card">
              <CalendarDays size={24} aria-hidden="true" />
              <div>
                <h3>{plan}</h3>
                <p>{t('Example plan · 7:00 PM')}</p>
                <span>
                  <Users size={13} aria-hidden="true" />
                  {t(' 8 example attendees')}
                </span>
              </div>
              <button className="secondary-button" onClick={() => setTab('Plans')}>
                {t('View plan')}
              </button>
            </div>
          </>
        )}
        {tab === 'About' && (
          <div className="about-group">
            <span className="eyebrow">{t('Something in common')}</span>
            <h2>{group.note}</h2>
            <p>{group.description}</p>
            <dl>
              <div>
                <dt>{t('Area')}</dt>
                <dd>{group.areas.join(' & ')}</dd>
              </div>
              <div>
                <dt>{t('Interest')}</dt>
                <dd>{t(group.interest)}</dd>
              </div>
              <div>
                <dt>{t('Members')}</dt>
                <dd>
                  {group.members}
                  {t(' (examples)')}
                </dd>
              </div>
            </dl>
            <p className="feature-note">
              {t('Google sign-in and group membership are part of the next milestone.')}
            </p>
            <button className="primary-button" disabled>
              {t('Join group · Coming soon')}
            </button>
          </div>
        )}
        {tab === 'Plans' && (
          <div className="about-group">
            <span className="eyebrow">{t('A reason to get together')}</span>
            <h2>{plan}</h2>
            <p>
              {t(
                'This sample shows how a group can organise a shared activity. A real date, location and RSVP will appear here when Plans is available.',
              )}
            </p>
            <div className="plan-detail">
              <CalendarDays size={22} aria-hidden="true" />
              <span>
                {t('Example time: 7:00 PM')}
                <br />
                <small>{t('8 example attendees · Location to be decided')}</small>
              </span>
            </div>
            <button className="primary-button" disabled>
              {t('RSVP · Coming soon')}
            </button>
          </div>
        )}
      </div>
      {tab === 'Chat' && (
        <div className="composer">
          <Plus size={21} aria-hidden="true" />
          <input
            aria-label={t('Group message')}
            placeholder={t('Messaging is coming soon')}
            disabled
          />
          <button className="send-button" aria-label={t('Send message (coming soon)')} disabled>
            <Send size={19} />
          </button>
        </div>
      )}
    </section>
  );
}
