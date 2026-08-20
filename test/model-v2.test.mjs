import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyAnswers, normalizeAnswers, validate, completeness,
  TARGETS, MODES,
} from '../src/model.js';
import { EXAMPLES } from '../data/examples.js';

// ── new answer fields ─────────────────────────────────────────────────────────

test('emptyAnswers carries the new v2 fields', () => {
  const a = emptyAnswers();
  assert.deepEqual(a.nonGoals, []);
  assert.deepEqual(a.doneWhen, []);
  assert.equal(a.target, 'generic');
});

test('normalizeAnswers cleans non-goals and doneWhen into de-duped lists', () => {
  const a = normalizeAnswers({
    pitch: 'p', mainAction: 'm', features: [{ name: 'F', does: 'd' }],
    nonGoals: 'No payroll\nNo payroll\nNo bank connections',
    doneWhen: ['User can log in', '', 'User can log in'],
  });
  assert.deepEqual(a.nonGoals, ['No payroll', 'No bank connections']);
  assert.deepEqual(a.doneWhen, ['User can log in']);
});

test('normalizeAnswers validates the target against the known list', () => {
  assert.equal(normalizeAnswers({ target: 'cursor' }).target, 'cursor');
  assert.equal(normalizeAnswers({ target: 'CURSOR' }).target, 'cursor');
  assert.equal(normalizeAnswers({ target: 'nonsense' }).target, 'generic');
  assert.equal(normalizeAnswers({}).target, 'generic');
});

test('TARGETS and MODES are the expected sets', () => {
  assert.ok(TARGETS.includes('generic'));
  assert.ok(TARGETS.includes('claude'));
  assert.deepEqual(MODES, ['quick', 'deep']);
});

// ── validation nudge for non-goals ────────────────────────────────────────────

test('validate warns (does not error) when no non-goals are named', () => {
  const v = validate({ pitch: 'p', mainAction: 'm', features: [{ name: 'F', does: 'd' }] });
  assert.equal(v.ok, true);
  assert.ok(v.warnings.some((w) => /non-goals/i.test(w)));
});

test('naming a non-goal clears that warning', () => {
  const v = validate({ pitch: 'p', mainAction: 'm', features: [{ name: 'F', does: 'd' }], nonGoals: ['No admin panel'] });
  assert.ok(!v.warnings.some((w) => /non-goals/i.test(w)));
});

// ── completeness meter ────────────────────────────────────────────────────────

test('completeness is 0..100 and monotonically rewards more detail', () => {
  const empty = completeness(emptyAnswers());
  assert.equal(empty.score, 0);
  assert.ok(empty.nudges.length > 0);

  const minimal = completeness({ pitch: 'p', mainAction: 'm', features: [{ name: 'F', does: 'd' }] });
  assert.ok(minimal.score > empty.score);

  const rich = completeness(EXAMPLES[0].answers);
  assert.ok(rich.score > minimal.score);
  assert.ok(rich.score <= 100);
});

test('a fully-filled example scores high', () => {
  const full = completeness({
    ...EXAMPLES[0].answers,
    nonGoals: ['No social feed'],
    doneWhen: ['Streaks persist'],
  });
  assert.ok(full.score >= 90, `expected >=90, got ${full.score}`);
});

test('completeness never exceeds 100 even with every bonus', () => {
  const c = completeness({
    pitch: 'p', audience: 'a', mainAction: 'm',
    features: [{ name: 'F1', does: 'd1' }, { name: 'F2', does: 'd2' }, { name: 'F3', does: 'd3' }],
    data: ['x', 'y'], nonGoals: ['n'], doneWhen: ['d'], integrations: ['stripe', 'email'],
  });
  assert.equal(c.score, 100);
  assert.equal(c.nudges.length, 0);
});

test('nudges are sorted highest-leverage first and describe what to add', () => {
  const c = completeness(emptyAnswers());
  for (let i = 1; i < c.nudges.length; i++) {
    assert.ok(c.nudges[i - 1].weight >= c.nudges[i].weight, 'nudges must be weight-descending');
  }
  assert.ok(c.nudges.every((n) => typeof n.label === 'string' && n.label.length > 0));
});

test('completeness is deterministic and does not throw on hostile input', () => {
  assert.doesNotThrow(() => completeness(null));
  assert.doesNotThrow(() => completeness({ features: 'x', data: 9, nonGoals: 5 }));
  const a = { pitch: 'p' };
  assert.equal(completeness(a).score, completeness(a).score);
});
