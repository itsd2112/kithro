import { ReportButton } from './Reporting';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { specificInterestLabel, type DirectMessage, type Person } from '@aaspaas/contracts';
import { getThread, sendMessage, PeopleError } from '../lib/people';
export function DirectChat({
  person,
  csrfToken,
  onBack,
  onRevoked,
}: {
  person: Person;
  csrfToken: string;
  onBack: () => void;
  onRevoked: (message: string) => void;
}) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [generation, setGeneration] = useState<number | null>(null);
  const [earlier, setEarlier] = useState(false);
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [moreBusy, setMoreBusy] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const retry = useRef<{ body: string; id: string } | null>(null);
  const alive = useRef(true);
  const revoked = useRef(onRevoked);
  const messageList = useRef<HTMLDivElement>(null);
  const followMessages = useRef(true);
  const chatHeading = useRef<HTMLElement>(null);
  useEffect(() => {
    chatHeading.current?.querySelector<HTMLElement>('h1')?.focus();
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
    if (e instanceof PeopleError && [401, 403, 404, 409].includes(e.status)) {
      setMessages([]);
      revoked.current(e.message);
    } else setError(e instanceof Error ? e.message : 'Could not load messages. Please retry.');
  }
  useEffect(() => {
    const controller = new AbortController();
    let reading = false,
      loaded = false,
      last = 0,
      currentGeneration = 0,
      currentRevision = 0;
    async function read() {
      if (reading || document.hidden) return;
      reading = true;
      try {
        const query = new URLSearchParams();
        if (loaded) {
          query.set('after', String(last));
          query.set('generation', String(currentGeneration));
        }
        let data = await getThread(person.connectionId!, query, controller.signal);
        if (loaded && (data.revision ?? 0) !== currentRevision) {
          data = await getThread(person.connectionId!, new URLSearchParams(), controller.signal);
          loaded = false;
          last = 0;
        }
        currentRevision = data.revision ?? 0;
        if (controller.signal.aborted) return;
        setGeneration(data.generation);
        currentGeneration = data.generation;
        if (!loaded) {
          setMessages(data.messages);
          setEarlier(data.hasEarlier);
          loaded = true;
        } else if (data.messages.length)
          setMessages((previous) =>
            [...new Map([...previous, ...data.messages].map((m) => [m.id, m])).values()].sort(
              (a, b) => a.sequence - b.sequence,
            ),
          );
        last = Math.max(last, data.messages.at(-1)?.sequence ?? 0);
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
  }, [person.connectionId, readAttempt]);
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    const list = messageList.current;
    if (list && followMessages.current) list.scrollTop = list.scrollHeight;
  }, [lastId]);
  async function loadEarlier() {
    if (!messages.length || generation === null) return;
    setMoreBusy(true);
    try {
      const data = await getThread(
        person.connectionId!,
        new URLSearchParams({
          before: String(messages[0]!.sequence),
          generation: String(generation),
        }),
      );
      if (!alive.current) return;
      followMessages.current = false;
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
    if (!body.trim() || generation === null || busy) return;
    const text = body.trim();
    const attempt =
      retry.current?.body === text ? retry.current : { body: text, id: crypto.randomUUID() };
    retry.current = attempt;
    setBusy(true);
    setError('');
    try {
      const message = await sendMessage(
        person.connectionId!,
        text,
        generation,
        attempt.id,
        csrfToken,
      );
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
    <section ref={chatHeading} className="direct-chat" aria-labelledby="chat-title">
      <button className="text-button" onClick={onBack}>
        <ArrowLeft size={16} />
        Connections
      </button>
      <div className="chat-heading">
        <span className="person-avatar" aria-hidden="true">
          {person.displayName.slice(0, 1)}
        </span>
        <div>
          <h1 id="chat-title" tabIndex={-1}>
            {person.displayName}
          </h1>
          <p>
            {person.locality} · Connected over{' '}
            {(person.sharedSpecificInterests.length
              ? person.sharedSpecificInterests.map(specificInterestLabel).join(', ')
              : person.sharedInterests.join(', ')) || 'shared interests'}
          </p>
        </div>
      </div>
      <p className="chat-note">Private conversation · Messages refresh every few seconds.</p>
      {earlier && (
        <button className="text-button" disabled={moreBusy} onClick={() => void loadEarlier()}>
          {moreBusy ? 'Loading…' : 'Load earlier messages'}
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
        aria-label={`Messages with ${person.displayName}`}
        aria-live="polite"
      >
        {generation === null ? (
          <p>Opening conversation…</p>
        ) : !messages.length ? (
          <p className="chat-empty">Say hello. A shared interest is a good place to start.</p>
        ) : (
          messages.map((m) => (
            <article key={m.id} className={`message-bubble ${m.mine ? 'is-mine' : ''}`}>
              <p>{m.body}</p>
              <time dateTime={m.createdAt}>
                {new Date(m.createdAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
              {!m.mine && m.body !== 'Message removed by moderation.' && (
                <ReportButton
                  className="message-report-button"
                  type="direct_message"
                  targetId={m.id}
                  label={`message from ${person.displayName}`}
                />
              )}
            </article>
          ))
        )}
      </div>
      {error && (
        <div className="form-error" role="alert">
          {error}{' '}
          <button className="text-button" onClick={() => setReadAttempt((v) => v + 1)}>
            Retry
          </button>
        </div>
      )}
      <form className="message-compose" onSubmit={submit}>
        <label className="sr-only" htmlFor="direct-message">
          Message
        </label>
        <textarea
          id="direct-message"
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
          placeholder="Write a message…"
          disabled={busy || generation === null}
        />
        <button
          className="primary-button"
          disabled={busy || generation === null || !body.trim()}
          type="submit"
        >
          <Send size={16} />
          {busy ? 'Sending…' : 'Send'}
        </button>
      </form>
    </section>
  );
}
