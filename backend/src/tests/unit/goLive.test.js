// F-15: certification rules and go live (pure parts: validation, defaults, merge, planner, quiz pass mark).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectiveRules, goLiveSchema, mergeRules, planGoLive, rulesPatchSchema } from '../../services/products/goLive.service.js';
import { programPassMark, QUIZ_PASS_MARK } from '../../services/quiz/quiz.service.js';

const ok = (v) => rulesPatchSchema.safeParse(v).success;

test('rules validation: every limit from the backlog', () => {
  const table = [
    [{ pass_mark: 60 }, true], [{ pass_mark: 80 }, true], [{ pass_mark: 100 }, true],
    [{ pass_mark: 70 }, false], [{ pass_mark: 0 }, false], [{ pass_mark: '80' }, false],
    [{ overall_pass_mark: 50 }, true], [{ overall_pass_mark: 100 }, true], [{ overall_pass_mark: 49 }, false],
    [{ overall_pass_mark: 101 }, false], [{ overall_pass_mark: 80.5 }, false],
    [{ strict_order: false }, true], [{ strict_order: 'no' }, false],
    [{ certificate_title: 'Certified Pro' }, true], [{ certificate_title: '   ' }, false], [{ certificate_title: 'x'.repeat(201) }, false],
    [{ min_practice_calls: null }, true], [{ min_practice_calls: 1 }, true], [{ min_practice_calls: 50 }, true],
    [{ min_practice_calls: 0 }, false], [{ min_practice_calls: 51 }, false],
    [{ cert_required_personas: 1 }, true], [{ cert_required_personas: 5 }, true], [{ cert_required_personas: 0 }, false], [{ cert_required_personas: 6 }, false],
    // F-21: the Practise and certificate switches
    [{ practice_requires_course: false }, true], [{ practice_requires_course: true }, true], [{ practice_requires_course: 'no' }, false],
    [{ scoring_confirmed: true }, true], [{ scoring_confirmed: 1 }, false], [{ scoring_confirmed: null }, false],
    [{}, false], [{ surprise: 1 }, false],
  ];
  for (const [input, expected] of table) assert.equal(ok(input), expected, JSON.stringify(input));
});

test('a rejected value gets a plain message', () => {
  const r = rulesPatchSchema.safeParse({ cert_required_personas: 9 });
  assert.equal(r.error.issues[0].message, 'Enter a whole number from 1 to 5.');
});

test('defaults keep today\'s behaviour', () => {
  assert.deepEqual(effectiveRules({}, 'HR One'), {
    pass_mark: 80, overall_pass_mark: 80, strict_order: true,
    certificate_title: 'Certified HR One Sales Professional', min_practice_calls: null, cert_required_personas: 1,
    practice_requires_course: true, scoring_confirmed: false,
  });
  assert.equal(effectiveRules({ strict_order: false }).strict_order, false);
  assert.equal(effectiveRules({ min_practice_calls: 5 }).min_practice_calls, 5);
});

test('F-21: the switches read as the learner side reads them', () => {
  // roleplayGates: only an explicit false opens Practise early; certificate.service.js: only true drops "Pilot"
  assert.equal(effectiveRules({ practice_requires_course: false }).practice_requires_course, false);
  assert.equal(effectiveRules({ practice_requires_course: null }).practice_requires_course, true);
  assert.equal(effectiveRules({ scoring_confirmed: true }).scoring_confirmed, true);
  assert.equal(effectiveRules({ scoring_confirmed: 'yes' }).scoring_confirmed, false);
  const next = mergeRules({ cert_required_personas: 2, go_live: { at: 'x' } }, { practice_requires_course: false, scoring_confirmed: true });
  assert.deepEqual(next, { cert_required_personas: 2, go_live: { at: 'x' }, practice_requires_course: false, scoring_confirmed: true });
});

test('merge touches only the rules and clears the minimum with null', () => {
  const stored = { pass_mark: 80, questions_before_live: true, go_live: { at: 'x' }, min_practice_calls: 5 };
  const next = mergeRules(stored, { pass_mark: 60, min_practice_calls: null });
  assert.equal(next.pass_mark, 60);
  assert.equal('min_practice_calls' in next, false);
  assert.equal(next.questions_before_live, true);
  assert.deepEqual(next.go_live, { at: 'x' });
  assert.equal(stored.pass_mark, 80); // input untouched
});

test('go live body: companies and teams are optional lists of ids', () => {
  const id = '3f2b8e9a-5a0b-4c53-9a53-0a8f5f6f1b11';
  assert.ok(goLiveSchema.safeParse({}).success);
  assert.ok(goLiveSchema.safeParse({ organizationIds: [id], inviteTeamIds: [id], settings: { pass_mark: 100 } }).success);
  assert.ok(!goLiveSchema.safeParse({ organizationIds: ['nope'] }).success);
  assert.ok(!goLiveSchema.safeParse({ settings: { pass_mark: 75 } }).success);
});

test('planner: enrols the new, tells the not-yet-told, and a second run does nothing', () => {
  const learners = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const first = planGoLive({ learners, enrolledIds: ['a'], notifiedIds: [], inviteUserIds: ['a', 'b'] });
  assert.deepEqual(first, { toEnrol: ['b', 'c'], toNotify: ['a', 'b'] });
  const second = planGoLive({ learners, enrolledIds: ['a', 'b', 'c'], notifiedIds: ['a', 'b'], inviteUserIds: ['a', 'b'] });
  assert.deepEqual(second, { toEnrol: [], toNotify: [] });
  // a learner who joins a chosen team later is told once
  assert.deepEqual(planGoLive({ learners, enrolledIds: ['a', 'b', 'c'], notifiedIds: ['a', 'b'], inviteUserIds: ['a', 'b', 'c', 'c'] }).toNotify, ['c']);
});

test('quiz pass mark comes from the program, 80 when unset or invalid', () => {
  assert.equal(QUIZ_PASS_MARK, 80);
  assert.equal(programPassMark(undefined), 80);
  assert.equal(programPassMark({}), 80);
  assert.equal(programPassMark({ pass_mark: 60 }), 60);
  assert.equal(programPassMark({ pass_mark: 100 }), 100);
  assert.equal(programPassMark({ pass_mark: 73 }), 80);
});
