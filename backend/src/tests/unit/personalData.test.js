import test from 'node:test';
import assert from 'node:assert/strict';
import { scrubPersonal } from '../../services/salesInputs/salesInputs.service.js';

const phones = [
  '98765 43210', '9876543210', '+91 98765-43210', '+919876543210', '(080) 2345 6789', '080-23456789', '1800 123 4567',
  '+65 6123 4567', '+45 12 34 56 78', '415-555-0123', '(415) 555-0123', '020 7946 0958', '01.23.45.67.89', '612 345 678', '+49 (0)30 12345678',
];
for (const phone of phones) {
  test(`a phone number is removed: ${phone}`, () => {
    assert.equal(scrubPersonal(`Call me on ${phone} today`), 'Call me on [phone removed] today');
  });
}

const kept = [
  'The demo is on 2026-12-14 at 10:30',
  'From 14-12-2026 10:30 to 15-12-2026 11:00',
  'Between 14.12.2026 - 20.12.2026 we are closed',
  'Between 2026-12-14 - 2026-12-20 we are closed',
  'Call from 10.30 - 11.30',
  'It costs ₹15000 - 25000 a year',
  'We paid Rs. 1250000000 in total',
  'About 15000 - 25000 rupees a month',
  'Order number 4500123456 is late',
  'See ORD-2026-000123456 and invoice no. 2026-0001234',
  'PO #4500123456',
  'Users per branch:\n1500\n2500\n3500',
  'Only 10 users, $4 each',
];
for (const text of kept) {
  test(`not a phone number: ${text.replace(/\n/g, ' / ')}`, () => assert.equal(scrubPersonal(text), text));
}

const mixed = [
  ['On 2026-12-14 98765 43210 called', 'On 2026-12-14 [phone removed] called'],
  ['Rs 500 98765 43210', null],
  ['Ravi 98765 43210 2026-12-14', null],
  ['Order: 98765 43210', null],
  ['Order 9876543210', null],
  ['Order +91 9876543210', null],
  ['order 415-555-0123', null],
  ['9876543210 Rs 500 paid', '[phone removed] Rs 500 paid'],
  ['₹500 - 9876543210', null],
  ['Tel-9876543210', null],
  ['+49 30-12-2012', null],
];
for (const [text, expected] of mixed) {
  test(`in doubt it is removed: ${text}`, () => {
    const out = scrubPersonal(text);
    if (expected) assert.equal(out, expected);
    assert.match(out, /\[phone removed\]/);
    assert.ok(!/9876543210|43210|0123|2012/.test(out), out);
  });
}

test('a very long text is read quickly', () => {
  const start = Date.now();
  for (const part of ['1 ', '1', '1-', '$1,', '1.1', '+(', 'order ']) scrubPersonal(part.repeat(50_000 / part.length));
  assert.ok(Date.now() - start < 3000, `${Date.now() - start} ms`);
});
