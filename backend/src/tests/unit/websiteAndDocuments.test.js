// Website reading and documents (plan items 34 to 37): robots.txt rules, a rejected "page removed" item,
// a document that is uploaded again, and the order of the Assistant's questions and answers.
import { fakeAI } from '../helpers/fakeAI.js'; // first: it sets the key before the configuration loads
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../helpers/fakeDb.js';
import config from '../../config/index.js';
import { isDisallowed, parseRobots } from '../../services/ingestion/crawler.js';
import { indexSource, pageChunks } from '../../services/ingestion/indexSource.service.js';
import { queueRemovedPages } from '../../services/sync/syncChanges.service.js';
import { askAssistant } from '../../services/assistant/assistant.service.js';

const MODEL = config.ai.gemini.embeddingModel;
const vector = () => Array.from({ length: config.ai.gemini.embeddingDims }, (_, i) => (i ? 0 : 1));
const embeddings = (request) => Response.json({ embeddings: request.body.requests.map(() => ({ values: vector() })) });

// ---- 34: robots.txt ----

const blocked = (rules, path) => isDisallowed(`https://acme.test${path}`, parseRobots(`User-agent: *\n${rules}`).rules);

test('robots.txt: a rule with * closes only what it names', () => {
  const rules = 'Disallow: /*?s=\nDisallow: /*/print/\nDisallow: /*.php$';
  assert.equal(blocked(rules, '/'), false);
  assert.equal(blocked(rules, '/pricing/'), false);
  assert.equal(blocked(rules, '/?s=crm'), true);
  assert.equal(blocked(rules, '/blog/?s=crm'), true);
  assert.equal(blocked(rules, '/blog/print/1'), true);
  assert.equal(blocked(rules, '/a/index.php'), true);
  assert.equal(blocked(rules, '/a/index.php5'), false);
  assert.equal(blocked(rules, '/a.php/b.php'), true);
});

test('robots.txt: the longest rule wins, and Allow wins a tie', () => {
  const rules = 'Disallow: /admin/\nAllow: /admin/public/\nDisallow: /page\nAllow: /page';
  assert.equal(blocked(rules, '/admin/x'), true);
  assert.equal(blocked(rules, '/admin/public/x'), false);
  assert.equal(blocked(rules, '/page'), false);
  assert.equal(blocked('Disallow: /\nAllow: /$', '/'), false);
  assert.equal(blocked('Disallow: /\nAllow: /$', '/x'), true);
  assert.equal(blocked('Disallow:', '/x'), false);
});

test('robots.txt: the same address in another spelling, and $ or * as plain characters', () => {
  assert.equal(blocked('Disallow: /café/', '/caf%C3%A9/menu'), true);
  assert.equal(blocked('Disallow: /%7ejoe/', '/~joe/'), true);
  assert.equal(blocked('Disallow: /a$b', '/a$b/c'), true);
  assert.equal(blocked('Disallow: /a%2A', '/a*'), true);
  assert.equal(blocked('Disallow: /a%2A', '/abc'), false);
  assert.equal(blocked('Disallow: /ab*b$', '/ab'), false); // the end may not reuse what the start matched
});

test('robots.txt: a rule with very many * is still quick', () => {
  const started = Date.now();
  assert.equal(blocked(`Disallow: /${'*a'.repeat(200)}*b$`, `/${'a'.repeat(5000)}`), false);
  assert.ok(Date.now() - started < 500);
});

// ---- 35: a page that is no longer on the website ----

const PRODUCT = { id: 'p1', name: 'Acme', organization_id: 'org-1' };
const goneWorld = (t, items) => fakeDb(t, {
  kb_sources: [{ id: 's1', product_id: 'p1', source_type: 'website', status: 'active', url: 'https://acme.test/old', title: 'Old' }],
  content_updates: items.map(([status, day], i) => ({
    id: `u${i}`, product_id: 'p1', source_id: 's1', change_type: 'removed', status, created_at: new Date(`2026-12-${day}T00:00:00Z`),
  })),
});

test('a "page removed" item that was rejected does not come back the next night', async (t) => {
  goneWorld(t, [['superseded', 10], ['rejected', 20]]);
  assert.equal((await queueRemovedPages(PRODUCT, [])).length, 0);
});

test('a waiting "page removed" item is not queued twice', async (t) => {
  goneWorld(t, [['rejected', 10], ['pending', 20]]);
  assert.equal((await queueRemovedPages(PRODUCT, [])).length, 0);
});

test('a page removed for the first time, or again after a newer item replaced the last one, is queued', async (t) => {
  goneWorld(t, []);
  assert.equal((await queueRemovedPages(PRODUCT, [])).length, 1);
  goneWorld(t, [['rejected', 10], ['superseded', 20]]);
  assert.equal((await queueRemovedPages(PRODUCT, [])).length, 1);
});

// ---- 36: a document that is uploaded again ----

const TEXT = 'Acme keeps every contract in one place. '.repeat(10);
const { hashes: [HASH], chunks: [CONTENT] } = pageChunks(TEXT, 'Handbook');

/** kb_chunks in memory. It answers the statements of kbStore.js and indexSource, each with the conditions written in it. */
function chunkWorld(t, chunk) {
  const requests = fakeAI(t, embeddings).requests;
  const db = fakeDb(t, {
    kb_sources: [{ id: 'new', organization_id: 'org-1', product_id: 'p1', source_type: 'document', url: 'doc://new', title: 'Handbook', text: TEXT }],
    kb_chunks: chunk ? [{ id: 'k1', product_id: 'p1', source_id: 'old', source_type: 'document', content: CONTENT, content_hash: HASH, embedding: 'kept', embedding_model: MODEL, metadata: { url: 'doc://old' }, ...chunk }] : [],
    $queryRawUnsafe: (sql, ...p) => {
      const rows = db.rows.kb_chunks;
      if (/^\s*SELECT/.test(sql)) return rows.filter((r) => p[1].includes(r.content_hash)).map((r) => ({ ...r, has_embedding: !!r.embedding }));
      if (/^\s*INSERT/.test(sql)) {
        if (rows.some((r) => r.content_hash === p[6])) return [];
        rows.push({ id: 'k2', source_id: p[2], status: p[4], content_hash: p[6] });
        return [{ id: 'k2' }];
      }
      if (/SET status = 'superseded'/.test(sql)) return [];
      const row = rows.find((r) => r.id === p[0] && r.status === 'superseded');
      assert.match(sql, /WHERE id = \$1::uuid AND status = 'superseded'/);
      if (!row) return [];
      Object.assign(row, { source_id: p[1], source_type: p[2], metadata: JSON.parse(p[3]), status: 'draft', embedding: p[4] ?? row.embedding, embedding_model: p[5] ?? row.embedding_model });
      return [{ id: row.id }];
    },
  });
  return { db, requests };
}

test('a document uploaded again takes over its old passages, without a new embedding', async (t) => {
  const { db, requests } = chunkWorld(t, { status: 'superseded' });
  const result = await indexSource('new');
  const [row] = db.rows.kb_chunks;
  assert.equal(db.rows.kb_chunks.length, 1);
  assert.equal(row.source_id, 'new');
  assert.equal(row.status, 'draft');
  assert.equal(row.metadata.url, 'doc://new');
  assert.equal(row.embedding, 'kept');
  assert.equal(requests.length, 0);
  assert.equal(result.embedded, 0);
});

test('an old passage gets a new embedding when it has none or one of another model', async (t) => {
  for (const change of [{ embedding_model: 'older-model' }, { embedding: null }]) {
    const { db, requests } = chunkWorld(t, { status: 'superseded', ...change });
    assert.equal((await indexSource('new')).embedded, 1);
    assert.equal(requests.length, 1);
    assert.equal(db.rows.kb_chunks[0].embedding_model, MODEL);
    assert.match(db.rows.kb_chunks[0].embedding, /^\[1,0/);
    t.mock.restoreAll();
  }
});

test('a passage that another live document uses stays there', async (t) => {
  for (const status of ['draft', 'published']) {
    const { db } = chunkWorld(t, { status });
    await indexSource('new');
    assert.equal(db.rows.kb_chunks[0].source_id, 'old');
    assert.equal(db.rows.kb_chunks[0].status, status);
    t.mock.restoreAll();
  }
});

test('a new document gets new passages', async (t) => {
  const { db } = chunkWorld(t, null);
  assert.equal((await indexSource('new')).embedded, 1);
  assert.equal(db.rows.kb_chunks[0].source_id, 'new');
});

// ---- 37: the order of question and answer ----

function assistantWorld(t, messages = []) {
  const ai = fakeAI(t, (request) => {
    if (request.url.includes('batchEmbedContents')) return embeddings(request);
    const events = [
      { model: 'm', choices: [{ delta: { content: 'The answer.' } }] },
      { model: 'm', choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0 } },
    ];
    return new Response(`${events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')}data: [DONE]\n\n`, { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const product = { id: 'p1', name: 'Acme', slug: 'acme', organization_id: 'org-1', settings: {}, companies: [] };
  const db = fakeDb(t, {
    products: [product],
    programs: [{ id: 'c1', name: 'Course', type: 'sales', status: 'published', settings: {}, organization_id: 'org-1', product_id: 'p1', product }],
    assistant_messages: messages,
  });
  return { ai, db };
}
const ADMIN = { id: 'sa', role: 'super_admin', organization_id: 'org-1' };

test('the question is saved with the time it was asked, the answer with the time it was finished', async (t) => {
  const { db } = assistantWorld(t);
  const before = Date.now();
  await askAssistant({ user: ADMIN, programId: 'c1', question: 'What is it?' });
  const [q, a] = db.args('assistant_messages.create').map((x) => x.data);
  assert.deepEqual([q.role, a.role], ['user', 'assistant']);
  assert.ok(q.created_at.getTime() >= before);
  assert.ok(a.created_at > q.created_at);
});

test('earlier messages saved with equal times reach the AI as question, then answer', async (t) => {
  const at = (m) => new Date(`2026-12-20T10:0${m}:00Z`);
  const row = (role, content, m) => ({ id: content, thread_id: 'th', user_id: 'sa', role, content, created_at: at(m) });
  // Both orders in the table: the time alone does not say which one came first
  const { ai } = assistantWorld(t, [row('user', 'Q1', 1), row('assistant', 'A1', 1), row('assistant', 'A2', 2), row('user', 'Q2', 2)]);
  await askAssistant({ user: ADMIN, programId: 'c1', threadId: 'th', question: 'Q3' });
  const sent = ai.requests.at(-1).body.messages.filter((m) => m.role !== 'system').slice(0, 4);
  assert.deepEqual(sent.map((m) => m.content), ['Q1', 'A1', 'Q2', 'A2']);
});
