import { useTranslation } from '../i18n';
import { ReportButton } from './Reporting';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { type GroupMessage, type CommunityGroup } from '@aaspaas/contracts';
import { getGroupThread, sendGroupMessage, GroupChatError } from '../lib/groups';
export function GroupChat({
  group,
  csrfToken,
  active,
  onRevoked,
}: {
  group: CommunityGroup;
  csrfToken: string;
  active: boolean;
  onRevoked: (message: string, unavailable?: boolean) => void;
}) {
  const { t, locale } = useTranslation();

  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [ready, setReady] = useState(false);
  const [earlier, setEarlier] = useState(false);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [moreBusy, setMoreBusy] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const revision = useRef(0);
  const lastRead = useRef<number | null>(null);
  const retry = useRef<{ body: string; id: string } | null>(null);
  const alive = useRef(true);
  const revoked = useRef(onRevoked);
  const messageList = useRef<HTMLDivElement>(null);
  const followMessages = useRef(true);
  const olderScroll = useRef<{ height: number; top: number } | null>(null);
  const chatHeading = useRef<HTMLElement>(null);
  useEffect(() => {
    chatHeading.current?.querySelector<HTMLElement>('h2')?.focus();
  }, []);
  useEffect(() => {
    revoked.current = onRevoked;
  }, [onRevoked]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  function failure(e: unknown) {
    if (!alive.current) return;
    if (e instanceof GroupChatError && [401, 403, 404].includes(e.status)) {
      setMessages([]);
      revoked.current(e.message, e.status === 404);
    } else setError(e instanceof Error ? e.message : 'Could not load messages. Please retry.');
  }
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    let reading = false;
    async function read() {
      if (reading || document.hidden) return;
      reading = true;
      try {
        const query = new URLSearchParams();
        if (lastRead.current !== null) {
          query.set('after', String(lastRead.current));
        }
        let data = await getGroupThread(group.id, query, controller.signal);
        if (lastRead.current !== null && (data.revision ?? 0) !== revision.current) {
          data = await getGroupThread(group.id, new URLSearchParams(), controller.signal);
          lastRead.current = null;
        }
        revision.current = data.revision ?? 0;
        if (controller.signal.aborted) return;
        setReady(true);
        if (lastRead.current === null) {
          setMessages(data.messages);
          setEarlier(data.hasEarlier);
        } else if (data.messages.length)
          setMessages((previous) =>
            [...new Map([...previous, ...data.messages].map((m) => [m.id, m])).values()].sort(
              (a, b) => a.sequence - b.sequence,
            ),
          );
        lastRead.current = Math.max(lastRead.current ?? 0, data.messages.at(-1)?.sequence ?? 0);
        setError('');
      } catch (e) {
        if (!controller.signal.aborted) failure(e);
      } finally {
        reading = false;
      }
    }
    void read();
    const timer = window.setInterval(() => void read(), 5000);
    const focus = () => void read();
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
    // A thread owns its cursor; callback updates must not restart its polling.
  }, [group.id, active, readAttempt]);
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    const list = messageList.current;
    if (list && followMessages.current) list.scrollTop = list.scrollHeight;
  }, [lastId]);
  useLayoutEffect(() => {
    const list = messageList.current;
    if (list && olderScroll.current) {
      list.scrollTop = olderScroll.current.top + list.scrollHeight - olderScroll.current.height;
      olderScroll.current = null;
    }
  }, [messages]);
  async function loadEarlier() {
    if (!messages.length || !ready) return;
    setMoreBusy(true);
    try {
      const data = await getGroupThread(
        group.id,
        new URLSearchParams({
          before: String(messages[0]!.sequence),
        }),
      );
      if (!alive.current) return;
      followMessages.current = false;
      if (messageList.current)
        olderScroll.current = {
          height: messageList.current.scrollHeight,
          top: messageList.current.scrollTop,
        };
      setMessages((previous) =>
        [...new Map([...data.messages, ...previous].map((m) => [m.id, m])).values()].sort(
          (a, b) => a.sequence - b.sequence,
        ),
      );
      setEarlier(data.hasEarlier);
    } catch (e) {
      failure(e);
    } finally {
      if (alive.current) setMoreBusy(false);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!body.trim() || !ready || busy) return;
    const text = body.trim();
    const attempt =
      retry.current?.body === text ? retry.current : { body: text, id: crypto.randomUUID() };
    retry.current = attempt;
    setBusy(true);
    setError('');
    try {
      const message = await sendGroupMessage(group.id, text, attempt.id, csrfToken);
      if (!alive.current) return;
      setMessages((previous) =>
        [...new Map([...previous, message].map((m) => [m.id, m])).values()].sort(
          (a, b) => a.sequence - b.sequence,
        ),
      );
      followMessages.current = true;
      setBody('');
      retry.current = null;
    } catch (e) {
      failure(e);
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  return (
    <section ref={chatHeading} className="direct-chat" aria-labelledby="group-chat-title">
      <h2 id="group-chat-title" tabIndex={-1}>
        {t('Group chat')}
      </h2>
      <p className="chat-note">
        {t('Members can read earlier messages too · Updates every few seconds.')}
      </p>
      {earlier && (
        <button className="text-button" disabled={moreBusy} onClick={() => void loadEarlier()}>
          {moreBusy ? t('Loading…') : t('Load earlier messages')}
        </button>
      )}
      <div
        ref={messageList}
        onScroll={(event) => {
          const list = event.currentTarget;
          followMessages.current = list.scrollHeight - list.scrollTop - list.clientHeight < 70;
        }}
        className="direct-messages"
        role="log"
        aria-label={t('Messages in {name}', { name: group.name })}
        aria-live="polite"
      >
        {!ready ? (
          <p>{t('Opening conversation…')}</p>
        ) : !messages.length ? (
          <p className="chat-empty">
            {t('Say hello. A shared interest is a good place to start.')}
          </p>
        ) : (
          messages.map((m) => (
            <article key={m.id} className={`message-bubble ${m.mine ? 'is-mine' : ''}`}>
              <strong className="group-message-sender">{m.mine ? t('You') : m.senderName}</strong>
              <p>{m.removed ? t('Message removed by moderation.') : m.body}</p>
              <time dateTime={m.createdAt}>
                {new Date(m.createdAt).toLocaleString(locale, {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
              {!m.mine && !m.removed && (
                <ReportButton
                  className="message-report-button"
                  type="group_message"
                  targetId={m.id}
                  label={t('message from {name}', { name: m.senderName })}
                />
              )}
            </article>
          ))
        )}
      </div>
      {error && (
        <div className="form-error" role="alert">
          {t(error)}{' '}
          <button className="text-button" onClick={() => setReadAttempt((v) => v + 1)}>
            {t('Retry')}
          </button>
        </div>
      )}
      <form className="message-compose" onSubmit={submit}>
        <label className="sr-only" htmlFor="group-message">
          {t('Message')}
        </label>
        <textarea
          id="group-message"
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          maxLength={2000}
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t('Write a message…')}
          disabled={busy || !ready}
        />
        <button className="primary-button" disabled={busy || !ready || !body.trim()} type="submit">
          <Send size={16} />
          {busy ? t('Sending…') : t('Send')}
        </button>
      </form>
    </section>
  );
}
