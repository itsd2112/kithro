import { useTranslation } from '../i18n';
import { ReportButton } from './Reporting';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, MessageCircle, Search, Users, UserPlus, X } from 'lucide-react';
import {
  interestSchema,
  specificInterestLabel,
  type ConnectionEntry,
  type Person,
} from '@aaspaas/contracts';
import { ListPlaceholder } from './ListPlaceholder';
import { useConnections, type ConnectionFilters } from '../hooks/use-connections';
import { getBlocked } from '../lib/people';
type Action = 'accept' | 'decline' | 'cancel' | 'remove' | 'block' | 'unblock';
export function ConnectionsWorkspace({
  filters,
  active: visible = true,
  onFilters,
  refreshKey,
  busy,
  busyPerson,
  onAction,
  onChat,
}: {
  filters: ConnectionFilters;
  active?: boolean;
  onFilters: (value: ConnectionFilters) => void;
  refreshKey: number;
  busy: boolean;
  busyPerson: string | null;
  onAction: (
    action: Action,
    p: { id: string; displayName: string; connectionId?: string | null },
  ) => Promise<boolean | undefined>;
  onChat: (person: Person) => void;
}) {
  const { t, locale } = useTranslation();

  const savedFilters = useRef(new Map<string, ConnectionFilters>());
  const requestDirection = useRef<'incoming' | 'outgoing'>('incoming');
  useEffect(() => {
    if (visible) document.getElementById('connections-title')?.focus({ preventScroll: true });
  }, [visible]);
  const data = useConnections(filters, refreshKey, busy, visible),
    id = useId();
  const [blockedOpen, setBlockedOpen] = useState(false),
    [blocked, setBlocked] = useState<{ id: string; displayName: string }[]>([]),
    [blockedError, setBlockedError] = useState(''),
    [blockedLoading, setBlockedLoading] = useState(false);
  useEffect(() => {
    if (!blockedOpen || !visible) return;
    const controller = new AbortController();
    setBlockedLoading(true);
    setBlockedError('');
    getBlocked(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setBlocked(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setBlockedError('Could not load blocked people. Close and reopen to retry.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setBlockedLoading(false);
      });
    return () => controller.abort();
  }, [blockedOpen, refreshKey, visible]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      document
        .querySelectorAll<HTMLDetailsElement>('.connection-options-menu[open]')
        .forEach((menu) => {
          if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
        });
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !(event.target instanceof Element)) return;
      const menu = event.target.closest<HTMLDetailsElement>('.connection-options-menu[open]');
      if (menu) {
        menu.open = false;
        menu.querySelector<HTMLElement>('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  const active =
    filters.section === 'incoming' || filters.section === 'outgoing' ? 'requests' : filters.section;
  const tabs = [
    { value: 'chats', label: 'Chats', count: data.counts.chats, icon: MessageCircle },
    { value: 'connected', label: 'My connections', count: data.counts.connected, icon: Users },
    { value: 'requests', label: 'Requests', count: data.counts.incoming, icon: UserPlus },
  ] as const;
  function change(section: ConnectionFilters['section']) {
    if (section === filters.section) return;
    savedFilters.current.set(filters.section, filters);
    if (section === 'incoming' || section === 'outgoing') requestDirection.current = section;
    onFilters(savedFilters.current.get(section) ?? { section, q: '', interest: 'All' });
  }
  function time(value: string) {
    const date = new Date(value);
    const sameDay = date.toDateString() === new Date().toDateString();
    return date.toLocaleString(
      locale,
      sameDay ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' },
    );
  }
  function row(p: ConnectionEntry) {
    const pending = busyPerson === p.id;
    return (
      <article
        className={`connection-row ${p.status === 'accepted' ? '' : 'is-request'}`}
        key={p.connectionId}
      >
        <span className="connection-avatar" aria-hidden="true">
          {p.displayName.slice(0, 1).toLocaleUpperCase()}
        </span>
        <div className="connection-row-copy">
          <h3>{p.displayName}</h3>
          <p className="connection-row-location">
            {p.locality} ·{' '}
            {p.sharedSpecificInterests.length
              ? p.sharedSpecificInterests.map((id) => t(specificInterestLabel(id))).join(', ')
              : p.sharedInterests.length
                ? p.sharedInterests.map((i) => t(i)).join(', ')
                : p.interests.map((i) => t(i)).join(', ')}
          </p>
          <p className="connection-preview">
            {p.lastMessage ? (
              <>
                {p.lastMessage.mine ? t('You: ') : ''}
                {p.lastMessage.removed
                  ? t('Message removed by moderation.')
                  : p.lastMessage.body.replace(/\s+/g, ' ')}
              </>
            ) : p.status === 'accepted' ? (
              t('You’re connected. Say hello.')
            ) : (
              p.purpose || t('Wants to connect over shared interests.')
            )}
          </p>
        </div>
        <div className="connection-row-actions">
          {p.lastMessage && (
            <time dateTime={p.lastMessage.createdAt}>{time(p.lastMessage.createdAt)}</time>
          )}
          <div className="connection-action-buttons">
            {p.status === 'accepted' ? (
              <button className="primary-button" disabled={busy} onClick={() => onChat(p)}>
                <MessageCircle size={15} aria-hidden="true" />
                {t('Chat')}
              </button>
            ) : p.status === 'incoming' ? (
              <>
                <button
                  className="primary-button"
                  disabled={busy}
                  onClick={async () => {
                    if (await onAction('accept', p)) onChat({ ...p, status: 'accepted' });
                  }}
                >
                  {pending ? t('Accepting…') : t('Accept & chat')}
                </button>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => void onAction('decline', p)}
                >
                  {t('Decline')}
                </button>
              </>
            ) : (
              <>
                <span className="request-status">{t('Request sent')}</span>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => void onAction('cancel', p)}
                >
                  {t('Cancel')}
                </button>
              </>
            )}
            <details className="connection-options-menu">
              <summary aria-label={t('Options for {name}', { name: p.displayName })}>•••</summary>
              <div>
                {p.status === 'accepted' && (
                  <button disabled={busy} onClick={() => void onAction('remove', p)}>
                    {t('Remove connection')}
                  </button>
                )}
                <ReportButton type="person" targetId={p.id} label={p.displayName}>
                  {t('Report person')}
                </ReportButton>
                <button disabled={busy} onClick={() => void onAction('block', p)}>
                  {t('Block person')}
                </button>
              </div>
            </details>
          </div>
        </div>
      </article>
    );
  }
  const title =
    active === 'chats'
      ? 'No chats yet'
      : active === 'connected'
        ? 'No connections yet'
        : filters.section === 'incoming'
          ? 'No requests for you'
          : 'No requests sent';
  const filtered = Boolean(filters.q.trim() || filters.interest !== 'All');
  return (
    <section className="connections-workspace" aria-labelledby="connections-title">
      <div className="section-heading">
        <div>
          <h2 id="connections-title" tabIndex={-1}>
            {t('Your connections')}
          </h2>
          <p>{t('Your people and conversations, easy to find.')}</p>
        </div>
        <button className="text-button" disabled={data.loading} onClick={data.reload}>
          {t('Refresh')}
        </button>
      </div>
      <div
        className="connection-tabs"
        role="tablist"
        aria-label={t('Connection sections')}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const buttons = [
              ...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
            ],
            current = buttons.indexOf(document.activeElement as HTMLButtonElement);
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? buttons.length - 1
                : (current + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) %
                  buttons.length;
          buttons[next]?.focus();
          buttons[next]?.click();
        }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.value}
              id={`${id}-${tab.value}`}
              role="tab"
              tabIndex={active === tab.value ? 0 : -1}
              aria-selected={active === tab.value}
              aria-controls={`${id}-panel`}
              onClick={() => {
                if (tab.value !== active)
                  change(tab.value === 'requests' ? requestDirection.current : tab.value);
              }}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{t(tab.label)}</span>
              <span className="connection-count">{tab.count}</span>
            </button>
          );
        })}
      </div>
      <div className="connection-filters">
        <div className="connections-search">
          <Search size={17} aria-hidden="true" />
          <label className="sr-only" htmlFor={`${id}-search`}>
            {t('Search connections by name, area or interest')}
          </label>
          <input
            id={`${id}-search`}
            type="search"
            maxLength={100}
            placeholder={t('Search name, area or interest')}
            value={filters.q}
            onChange={(e) => onFilters({ ...filters, q: e.target.value })}
          />
          {filters.q && (
            <button
              className="icon-button"
              aria-label={t('Clear connection search')}
              onClick={() => onFilters({ ...filters, q: '' })}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <label className="connection-interest">
          <span className="sr-only">{t('Connection interest')}</span>
          <select
            value={filters.interest}
            onChange={(e) =>
              onFilters({ ...filters, interest: e.target.value as ConnectionFilters['interest'] })
            }
          >
            <option value="All">{t('All interests')}</option>
            {interestSchema.options.map((value) => (
              <option key={value} value={value}>
                {value === 'Study' ? t('Study & exams') : t(value)}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>
      {active === 'requests' && (
        <div className="request-directions" role="group" aria-label={t('Request direction')}>
          <button aria-pressed={filters.section === 'incoming'} onClick={() => change('incoming')}>
            {t('Received ')}
            <span>{data.counts.incoming}</span>
          </button>
          <button aria-pressed={filters.section === 'outgoing'} onClick={() => change('outgoing')}>
            {t('Sent ')}
            <span>{data.counts.outgoing}</span>
          </button>
        </div>
      )}
      {filtered && (
        <button
          className="text-button"
          onClick={() => onFilters({ ...filters, q: '', interest: 'All' })}
        >
          {t('Clear search & filters')}
        </button>
      )}
      <div
        id={`${id}-panel`}
        className="connection-panel"
        role="tabpanel"
        aria-labelledby={`${id}-${active}`}
        aria-busy={data.loading || data.moreLoading}
      >
        {data.error && (
          <div className="form-error" role="alert">
            {t(data.error)}{' '}
            <button className="text-button" onClick={data.reload}>
              {t('Retry')}
            </button>
          </div>
        )}
        {data.loading && !data.hasLoaded ? (
          <ListPlaceholder
            label={t(
              active === 'requests'
                ? 'Loading your requests…'
                : active === 'chats'
                  ? 'Loading your chats…'
                  : 'Loading your connections…',
            )}
          />
        ) : data.items.length ? (
          <>
            <p className="connection-list-caption" role="status">
              {data.items.length}
              {t(' shown ·')}{' '}
              {active === 'chats' ? t('Recent conversations first') : t('Recent activity first')}
            </p>
            <div className="connection-list">{data.items.map(row)}</div>
            {data.nextCursor && (
              <div className="load-more">
                <button
                  className="secondary-button"
                  disabled={data.loading || data.moreLoading || busy}
                  onClick={() => void data.loadMore()}
                >
                  {data.moreLoading ? t('Loading…') : t('Load more')}
                </button>
              </div>
            )}
          </>
        ) : (
          !data.error && (
            <div className="empty-state">
              <MessageCircle size={27} aria-hidden="true" />
              <h3>{filtered ? t('No matching connections') : t(title)}</h3>
              <p>
                {filtered
                  ? t('Try a different name, town or interest. Search includes your full list.')
                  : active === 'chats'
                    ? t(
                        'Start a conversation from My connections. It will appear here after the first message.',
                      )
                    : active === 'connected'
                      ? t('Accepted connections will appear here.')
                      : filters.section === 'incoming'
                        ? t('New connection requests will appear here.')
                        : t(
                            'Requests you send will appear here until they’re accepted or cancelled.',
                          )}
              </p>
              {active === 'chats' && !filtered && (
                <button className="secondary-button" onClick={() => change('connected')}>
                  {t('See my connections')}
                </button>
              )}
            </div>
          )
        )}
      </div>
      <details
        className="blocked-list"
        open={blockedOpen}
        onToggle={(e) => setBlockedOpen(e.currentTarget.open)}
      >
        <summary>{t('Blocked people')}</summary>
        {blockedLoading ? (
          <p className="field-hint" role="status">
            {t('Loading…')}
          </p>
        ) : blockedError ? (
          <p role="alert" className="field-hint">
            {t(blockedError)}
          </p>
        ) : blocked.length ? (
          blocked.map((p) => (
            <div key={p.id}>
              <span>{p.displayName}</span>
              <button
                className="text-button"
                disabled={busy}
                onClick={() => void onAction('unblock', p)}
              >
                {t('Unblock')}
              </button>
            </div>
          ))
        ) : (
          <p className="field-hint">{t('You haven’t blocked anyone.')}</p>
        )}
      </details>
    </section>
  );
}
