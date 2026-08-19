import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUESTIONS, DEPLOYMENTS, INTEGRATIONS,
  emptyAnswers, clean, toList, toBool,
  normalizeFeature, isBlankFeature, normalizeAnswers, validate,
} from '../src/model.js';

test('QUESTIONS covers the 10-question script by number', () => {
  const nums = QUESTIONS.map((q) => q.num);
  // features covers 4-6, so numbers present are 1,2,3,4,7,8,9,10
  assert.ok(nums.includes(1) && nums.includes(3) && nums.includes(10));
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, QUESTIONS.length, 'ids unique');
});

test('emptyAnswers is a valid shape with three feature slots', () => {
  const a = emptyAnswers();
  assert.equal(a.features.length, 3);
  assert.equal(a.deployment, 'web');
  assert.deepEqual(a.data, []);
});

test('clean collapses whitespace and trims', () => {
  assert.equal(clean('  hello   world \n '), 'hello world');
  assert.equal(clean(null), '');
  assert.equal(clean(undefined), '');
});

test('toList splits on newlines and commas, trims, dedupes case-insensitively', () => {
  assert.deepEqual(toList('habits\ncheck-ins, habits'), ['habits', 'check-ins']);
  assert.deepEqual(toList(['a', 'A', ' b ']), ['a', 'b']);
  assert.deepEqual(toList(''), []);
});

test('toBool accepts the strings people type', () => {
  assert.equal(toBool('yes'), true);
  assert.equal(toBool('Y'), true);
  assert.equal(toBool('1'), true);
  assert.equal(toBool('on'), true);
  assert.equal(toBool('no'), false);
  assert.equal(toBool(''), false);
  assert.equal(toBool(true), true);
});

test('normalizeFeature trims all four fields', () => {
  const f = normalizeFeature({ name: '  A ', does: ' does ', input: ' in ', output: ' out ' });
  assert.deepEqual(f, { name: 'A', does: 'does', input: 'in', output: 'out' });
});

test('isBlankFeature detects empty features', () => {
  assert.equal(isBlankFeature({ name: '', does: '', input: '', output: '' }), true);
  assert.equal(isBlankFeature(null), true);
  assert.equal(isBlankFeature({ name: 'x' }), false);
});

test('normalizeAnswers drops "none" and unknown integrations', () => {
  const a = normalizeAnswers({ integrations: ['stripe', 'none', 'telepathy', 'email'] });
  assert.deepEqual(a.integrations.sort(), ['email', 'stripe']);
});

test('normalizeAnswers dedupes integrations', () => {
  const a = normalizeAnswers({ integrations: ['stripe', 'stripe', 'STRIPE'] });
  assert.deepEqual(a.integrations, ['stripe']);
});

test('normalizeAnswers falls back to web for bad deployment', () => {
  assert.equal(normalizeAnswers({ deployment: 'hologram' }).deployment, 'web');
  assert.equal(normalizeAnswers({ deployment: 'MOBILE' }).deployment, 'mobile');
});

test('normalizeAnswers always yields exactly 3 features', () => {
  assert.equal(normalizeAnswers({ features: [{ name: 'only one' }] }).features.length, 3);
  assert.equal(normalizeAnswers({ features: [{}, {}, {}, {}, {}] }).features.length, 3);
});

test('normalizeAnswers never throws on garbage input', () => {
  assert.doesNotThrow(() => normalizeAnswers(null));
  assert.doesNotThrow(() => normalizeAnswers(42));
  assert.doesNotThrow(() => normalizeAnswers({ features: 'not an array' }));
});

test('validate requires pitch, main action, at least one feature', () => {
  const r = validate(emptyAnswers());
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /pitch/i.test(e)));
  assert.ok(r.errors.some((e) => /main action/i.test(e)));
  assert.ok(r.errors.some((e) => /feature/i.test(e)));
});

test('validate passes a complete answer set', () => {
  const r = validate({
    pitch: 'A thing', mainAction: 'do it',
    features: [{ name: 'F', does: 'does', input: 'i', output: 'o' }],
    audience: 'people', data: ['stuff'],
  });
  assert.equal(r.ok, true);
  assert.equal(r.errors.length, 0);
});

test('validate warns on missing audience and empty data', () => {
  const r = validate({
    pitch: 'A thing', mainAction: 'do it',
    features: [{ name: 'F', does: 'does' }],
  });
  assert.ok(r.warnings.some((w) => /audience/i.test(w)));
  assert.ok(r.warnings.some((w) => /data model/i.test(w)));
});

test('DEPLOYMENTS and INTEGRATIONS constants are sane', () => {
  assert.deepEqual(DEPLOYMENTS, ['web', 'mobile', 'desktop']);
  assert.ok(INTEGRATIONS.includes('stripe'));
  assert.ok(!INTEGRATIONS.includes('none'));
});
