/** Item 47: no emails and phone numbers in the log, in no field. Ids stay, or a problem cannot be traced. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import winston from 'winston';
import { Prisma } from '@prisma/client';
import logger from '../../config/logger.js';

/** What the log files get for one call. */
async function logged(write) {
  let line = '';
  const stream = new Writable({ write(chunk, _, next) { line += chunk; next(); } });
  const { format } = logger.transports.find((x) => x.filename === 'combined.log');
  const transport = new winston.transports.Stream({ stream, format, level: 'debug' });
  logger.add(transport);
  write();
  await new Promise((r) => { setImmediate(r); });
  logger.remove(transport);
  return JSON.parse(line);
}

test('emails and phone numbers are masked in every field', async () => {
  const meta = { email: 'asha@acme.in', deep: { to: ['ravi@acme.in', { phone: '+91 98765 43210' }] }, error: new Error('no mailbox asha@acme.in') };
  const out = await logged(() => logger.error('Not sent to asha@acme.in, 9876543210', meta));
  assert.equal(out.message, 'Not sent to [email], [phone]');
  assert.equal(out.email, '[email]');
  assert.deepEqual(out.deep, { to: ['[email]', { phone: '[phone]' }] });
  assert.equal(out.error.message, 'no mailbox [email]');
  assert.equal(meta.email, 'asha@acme.in'); // the caller's own data does not change
  assert.equal(meta.deep.to[0], 'ravi@acme.in');
});

test('an email in a web address is masked too', async () => {
  const out = await logged(() => logger.warn('x', { path: '/api/users?search=asha.k%2Bb%40acme.in&page=2' }));
  assert.equal(out.path, '/api/users?search=[email]&page=2');
});

test('ids, dates and numbers stay', async () => {
  const meta = {
    userId: '12345678-1234-4234-8234-123456789012',
    path: '/api/learn/98765432-1098-4765-8432-109876543210/quiz',
    hash: '1234567890123456789012345678901234567890',
    at: new Date('2026-12-28T10:15:30.123Z'),
    day: '2026-12-28 10:15:30',
    tokens: 9876543210,
    none: null,
    cost: new Prisma.Decimal('0.0123'),
  };
  const { level, message, timestamp, ...out } = await logged(() => logger.info('Quiz 98765432-1098-4765-8432-109876543210', meta));
  assert.deepEqual(out, { ...meta, at: '2026-12-28T10:15:30.123Z', cost: '0.0123' });
  assert.equal(message, 'Quiz 98765432-1098-4765-8432-109876543210');
});

test('an error as the only argument, and data that points to itself', async () => {
  const out = await logged(() => logger.error(new Error('asha@acme.in is gone')));
  assert.equal(out.message, '[email] is gone');
  assert.match(out.stack, /\[email\] is gone[\s\S]*logMasking/);
  const loop = { email: 'asha@acme.in' };
  loop.self = loop;
  assert.equal((await logged(() => logger.info('loop', { loop }))).loop.email, '[email]');
});

test('the line for a request keeps its status, size and time', async () => {
  const { requestLine } = await import('../../config/logger.js');
  const line = requestLine({ method: () => 'GET', url: () => '/api/lessons/12', status: () => '200', res: () => '123456', 'response-time': () => '12.345' }, {}, {});
  const out = await logged(() => logger.http(line));
  assert.equal(out.message, 'GET /api/lessons/12, 200, 123456 bytes, 12.345 ms');
});
