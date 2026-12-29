import { useEffect, useRef, useState } from 'react';
import { App, Drawer, Input, Space, Tag, Typography } from 'antd';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api, { errorMessage, postStream } from '../services/api.js';
import Markdown from './Markdown.jsx';
import SourceLink from './SourceLink.jsx';
import { Band, Button, Empty, IconButton } from './scoped.jsx';

/** Source chips under an answer: lessons link inside the app, pages to the website. */
function Sources({ sources, text }) {
  const cited = new Set([...(text || '').matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
  const shown = sources.filter((s) => cited.has(s.n));
  if (!shown.length) return null;
  return (
    <Space size={[4, 4]} wrap style={{ marginTop: 6 }}>
      {shown.map((s) => (
        <Tag key={s.n}>
          [{s.n}]{' '}
          {s.kind === 'lesson' ? <Link to={`/learn/lessons/${s.lesson_id}`}>{s.title}</Link> : <SourceLink url={s.url} label={s.title} />}
        </Tag>
      ))}
    </Space>
  );
}

const CLOSED_EARLY = 'The connection closed before the answer was finished.';

/**
 * Learning Assistant side drawer (doc 06 Sprint 4). Answers stream in; each
 * answer shows its sources and can be rated. Questions are tied to the current
 * module when there is one.
 */
export default function AssistantDrawer({ open, onClose, programId, moduleId = null, moduleTitle = null }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState([]); // { role, content, sources?, id?, rating? }
  const [threadId, setThreadId] = useState(null);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { text, question }: question is set when it can be asked again
  const abortRef = useRef(null);
  const listRef = useRef(null); // the scrolling message list
  const scrolledRef = useRef(false);

  const { data: status } = useQuery({
    queryKey: ['assistant-status'],
    queryFn: () => api.get('/learn/assistant/status').then((r) => r.data),
    enabled: open,
  });

  // A new module starts a new conversation
  useEffect(() => {
    setMessages([]);
    setThreadId(null);
    setError(null);
  }, [moduleId]);
  useEffect(() => {
    // Scroll only the message list, never the page (matters on phones)
    const el = listRef.current;
    if (!el) return;
    // First fill jumps (layout may still be settling); later messages glide
    if (scrolledRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      return;
    }
    scrolledRef.current = true;
    el.scrollTop = el.scrollHeight;
    // Web fonts can re-wrap the text after this; snap to the bottom again once they load
    document.fonts?.ready.then(() => { el.scrollTop = el.scrollHeight; });
  }, [messages]);
  useEffect(() => () => abortRef.current?.abort(), []);

  // D11: the daily limit is said before a question is typed
  const full = !!status?.limit && status.used >= status.limit;

  /** Sends the typed question, or `again`: the last question, whose answer did not arrive. */
  async function ask(again = null) {
    const q = again || question.trim();
    if (q.length < 2 || busy || full) return;
    if (!again) setQuestion('');
    setError(null);
    setBusy(true);
    setMessages((m) => [...(again ? m.slice(0, -1) : m), { role: 'user', content: q }, { role: 'assistant', content: '', sources: [], pending: true }]);
    const updateLast = (fn) => setMessages((m) => [...m.slice(0, -1), fn(m[m.length - 1])]);
    abortRef.current = new AbortController();
    let finished = false;
    try {
      await postStream(
        '/learn/assistant/ask',
        { programId, moduleId, threadId, question: q },
        (event, data) => {
          if (event === 'meta') {
            setThreadId(data.threadId);
            updateLast((a) => ({ ...a, sources: data.sources }));
          } else if (event === 'delta') {
            updateLast((a) => ({ ...a, content: a.content + data.text }));
          } else if (event === 'done') {
            finished = true;
            updateLast((a) => ({ ...a, id: data.messageId, pending: false }));
            queryClient.invalidateQueries({ queryKey: ['assistant-status'] });
          } else if (event === 'error') {
            throw new Error(data.message);
          }
        },
        { signal: abortRef.current.signal },
      );
      // 7A: the stream can end without "done" (a dropped connection, a server restart)
      if (!finished) throw new Error(CLOSED_EARLY);
    } catch (err) {
      if (err.name !== 'AbortError') {
        // fetch reports a lost connection as a TypeError. A refusal (limit, no access) would be refused again.
        const refused = err.response?.status >= 400 && err.response.status < 500;
        setError({ text: err.name === 'TypeError' ? CLOSED_EARLY : errorMessage(err), question: refused ? null : q });
        setMessages((m) => m.slice(0, -1)); // drop the unfinished answer
      }
    } finally {
      setBusy(false);
    }
  }

  async function rate(msg, rating) {
    try {
      await api.post('/feedback', { target_type: 'answer', target_id: msg.id, rating });
      setMessages((m) => m.map((x) => (x.id === msg.id ? { ...x, rating } : x)));
      message.success(rating > 0 ? 'Thanks. Your rating is saved.' : 'Thanks. Your rating is saved, so that we can check this answer.');
    } catch (err) {
      message.error(errorMessage(err));
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={520}
      title={<Space direction="vertical" size={0}><span>Learning Assistant</span>{moduleTitle && <Typography.Text type="secondary">{moduleTitle}</Typography.Text>}</Space>}
      extra={status && <Typography.Text type="secondary">{status.used}/{status.limit} today</Typography.Text>}
      styles={{ body: { display: 'flex', flexDirection: 'column', padding: 0 } }}
    >
      <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
        {messages.length === 0 && (
          <Empty title="What would you like to know?">
            Ask about the product, buyers, competitors or how to answer an objection. Answers come from the course and the website, with sources.
          </Empty>
        )}
        {messages.map((m, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 12 }}>
            <div
              style={{
                maxWidth: '88%',
                padding: '8px 12px',
                borderRadius: 10,
                background: m.role === 'user' ? 'var(--mw-primary-soft)' : 'var(--mw-surface-2)',
              }}
            >
              {m.role === 'user' ? (
                <Typography.Text>{m.content}</Typography.Text>
              ) : (
                <>
                  {m.content ? <Markdown compact>{m.content}</Markdown> : <Typography.Text type="secondary">Thinking…</Typography.Text>}
                  <Sources sources={m.sources || []} text={m.content} />
                  {m.id && (
                    <Space style={{ marginTop: 6 }}>
                      {m.rating ? (
                        <Typography.Text type="secondary">You rated this answer {m.rating === 1 ? 'helpful' : 'wrong or unhelpful'}.</Typography.Text>
                      ) : (
                        <>
                          <IconButton plain icon="thumbUp" label="Helpful" onClick={() => rate(m, 1)} />
                          <IconButton plain icon="thumbDown" label="Wrong or unhelpful" onClick={() => rate(m, -1)} />
                        </>
                      )}
                    </Space>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <div style={{ borderTop: '1px solid var(--mw-border)', padding: 12 }}>
        {error && <Band tone="bad"><p>{error.text}</p>{error.question && <div><Button size="sm" onClick={() => ask(error.question)}>Ask again</Button></div>}</Band>}
        {full && !error && <Band tone="warn"><p>You have asked all {status.limit} questions for today. More open at midnight (IST).</p></Band>}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          <Input.TextArea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onPressEnter={(e) => {
              if (!e.shiftKey) {
                e.preventDefault();
                ask();
              }
            }}
            placeholder="Ask a question (Enter to send)"
            autoSize={{ minRows: 1, maxRows: 4 }}
            maxLength={1000}
            disabled={busy || full}
          />
          <IconButton icon="send" label="Send" disabled={busy || full} onClick={() => ask()} />
        </div>
      </div>
    </Drawer>
  );
}
