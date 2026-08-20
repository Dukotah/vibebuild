import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TILES, SEEDS, tileById, tileCategories, seedById, applyTiles, seedAnswers,
} from '../src/seeds.js';
import { normalizeAnswers, isBlankFeature, INTEGRATIONS } from '../src/model.js';
import { deriveSpec } from '../src/derive.js';
import { renderMarkdown } from '../src/spec.js';
import { renderQuickPrompt } from '../src/prompt.js';

// ── tile catalog integrity ────────────────────────────────────────────────────

test('every tile has a unique id, label, category, and a well-formed feature', () => {
  const ids = new Set();
  for (const t of TILES) {
    assert.ok(t.id && !ids.has(t.id), `duplicate/empty tile id: ${t.id}`);
    ids.add(t.id);
    assert.ok(t.label && typeof t.label === 'string');
    assert.ok(t.category && typeof t.category === 'string');
    assert.ok(t.feature && t.feature.name && t.feature.does, `${t.id} needs a feature name + does`);
  }
});

test('tile implied integrations are all real integrations the engine understands', () => {
  for (const t of TILES) {
    for (const i of t.integrations || []) {
      assert.ok(INTEGRATIONS.includes(i), `tile ${t.id} implies unknown integration ${i}`);
    }
  }
});

test('tileById and tileCategories behave', () => {
  assert.equal(tileById('payments').id, 'payments');
  assert.equal(tileById('nope'), undefined);
  const cats = tileCategories();
  assert.ok(cats.includes('Foundations'));
  assert.equal(new Set(cats).size, cats.length, 'categories are distinct');
});

// ── applyTiles ────────────────────────────────────────────────────────────────

test('applyTiles fills empty feature slots with the tile feature spec', () => {
  const a = applyTiles(undefined, ['payments']);
  const named = a.features.filter((f) => f.name);
  assert.equal(named.length, 1);
  assert.equal(named[0].name, 'Payments');
  assert.match(named[0].does, /Stripe/);
});

test('applyTiles folds in implied accounts, integrations, and data', () => {
  const a = normalizeAnswers(applyTiles(undefined, ['payments']));
  assert.equal(a.accounts, true);
  assert.ok(a.integrations.includes('stripe'));
  assert.ok(a.data.map((d) => d.toLowerCase()).includes('payments'));
});

test('applyTiles never overflows past three features', () => {
  const a = applyTiles(undefined, ['auth', 'crud', 'search', 'upload', 'ai', 'chat']);
  assert.equal(a.features.length, 3);
  assert.ok(a.features.every((f) => f.name), 'all three slots filled');
});

test('applyTiles preserves existing filled features and only fills blanks', () => {
  const start = {
    features: [
      { name: 'My custom thing', does: 'does a custom thing', input: 'x', output: 'y' },
      { name: '', does: '', input: '', output: '' },
      { name: '', does: '', input: '', output: '' },
    ],
  };
  const a = applyTiles(start, ['search']);
  assert.equal(a.features[0].name, 'My custom thing');
  assert.equal(a.features[1].name, 'Search & filtering');
});

test('applyTiles is idempotent for the same tile (no duplicate feature)', () => {
  const once = applyTiles(undefined, ['search']);
  const twice = applyTiles(once, ['search']);
  const named = twice.features.filter((f) => f.name);
  assert.equal(named.length, 1);
});

test('applyTiles ignores unknown tile ids and tolerates hostile input', () => {
  assert.doesNotThrow(() => applyTiles(null, ['nope', 42, null]));
  const a = applyTiles({ features: 'not-array', data: 9 }, ['nope']);
  assert.equal(a.features.length, 3);
  assert.ok(a.features.every(isBlankFeature));
});

test('applyTiles does not mutate the input answers object', () => {
  const start = { features: [{ name: '', does: '', input: '', output: '' }], data: ['a'] };
  const snapshotData = start.data.slice();
  applyTiles(start, ['payments']);
  assert.deepEqual(start.data, snapshotData, 'input data untouched');
  assert.equal(start.features.length, 1, 'input features untouched');
});

// ── seeds ─────────────────────────────────────────────────────────────────────

test('every seed references only real tiles and carries non-goals', () => {
  for (const [id, seed] of Object.entries(SEEDS)) {
    assert.ok(seed.pitch && seed.mainAction, `${id} needs pitch + mainAction`);
    assert.ok(seed.nonGoals && seed.nonGoals.length, `${id} needs starter non-goals`);
    for (const tid of seed.tiles) assert.ok(tileById(tid), `${id} references unknown tile ${tid}`);
  }
});

test('seedById returns the seed or undefined', () => {
  assert.equal(seedById('saas').label, 'SaaS / web app');
  assert.equal(seedById('missing'), undefined);
});

test('seedAnswers produces a rich, valid, derivable answer set', () => {
  const raw = seedAnswers('saas');
  const a = normalizeAnswers(raw);
  assert.ok(a.pitch, 'has pitch');
  assert.ok(a.mainAction, 'has main action');
  assert.ok(a.features.filter((f) => !isBlankFeature(f)).length >= 1, 'has features');
  assert.ok(a.nonGoals.length >= 1, 'has non-goals');
  // the derive engine must accept it and produce entities + routes
  const spec = deriveSpec(raw);
  assert.ok(spec.dataModel.length >= 1);
  assert.ok(spec.api.routes.length >= 1);
});

test('seedAnswers for an unknown id returns an empty answer set', () => {
  const a = normalizeAnswers(seedAnswers('nope'));
  assert.equal(a.pitch, '');
  assert.equal(a.features.filter((f) => !isBlankFeature(f)).length, 0);
});

test('every seed renders clean markdown in both modes (no leaks)', () => {
  for (const id of Object.keys(SEEDS)) {
    const raw = seedAnswers(id);
    for (const md of [renderMarkdown(raw), renderQuickPrompt(raw)]) {
      assert.ok(!/undefined/.test(md), `${id} leaks undefined`);
      assert.ok(!/\[object Object\]/.test(md), `${id} leaks object`);
      assert.ok(!/NaN/.test(md), `${id} leaks NaN`);
      assert.match(md, /## Out of Scope/, `${id} must carry the non-goals block`);
    }
  }
});

test('seedAnswers is deterministic', () => {
  assert.deepEqual(seedAnswers('marketplace'), seedAnswers('marketplace'));
});
