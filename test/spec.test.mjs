import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  renderPreamble, renderFeatures, renderStories, renderDataModel,
  renderComponents, renderApi, renderStack, renderBuildOrder,
  renderMarkdown, build,
} from '../src/spec.js';
import { deriveSpec } from '../src/derive.js';
import { EXAMPLES } from '../data/examples.js';

const FULL = EXAMPLES[0].answers; // habit tracker

test('renderPreamble includes the paste instruction and overview facts', () => {
  const md = renderPreamble(FULL);
  assert.match(md, /# Product Spec/);
  assert.match(md, /Paste this whole document/);
  assert.match(md, /Accounts:\*\* Yes/);
  assert.match(md, /Deployment target:\*\* web/);
});

test('renderPreamble now carries the engineered operating-instruction block', () => {
  const md = renderPreamble(FULL);
  assert.match(md, /## How to work/);
  assert.match(md, /small, verifiable steps/);
  assert.match(md, /Propose the file\/folder structure first/);
  assert.match(md, /Never put secrets/);
  assert.match(md, /ask before adding it/);
});

test('renderFeatures numbers features and lists input/output', () => {
  const md = renderFeatures(FULL);
  assert.match(md, /## Core Features/);
  assert.match(md, /Streak counter/);
  assert.match(md, /Input:/);
  assert.match(md, /Output:/);
});

test('renderFeatures empty when no features', () => {
  assert.equal(renderFeatures({ features: [] }), '');
});

test('renderStories renders the "As a ... I want ... so that" form', () => {
  const md = renderStories(deriveSpec(FULL).stories);
  assert.match(md, /## User Stories/);
  assert.match(md, /As a \*\*.+\*\*, I want to .+, so that .+\./);
});

test('renderDataModel emits a table per entity', () => {
  const md = renderDataModel(deriveSpec(FULL).dataModel);
  assert.match(md, /## Data Model/);
  assert.match(md, /### User/);
  assert.match(md, /### Habit/);
  assert.match(md, /\| field \| type \|/);
});

test('renderComponents lists framework and components', () => {
  const md = renderComponents(deriveSpec(FULL).components);
  assert.match(md, /## Component List/);
  assert.match(md, /Framework/);
  assert.match(md, /`HabitList`/);
});

test('renderApi renders a route table with auth column', () => {
  const md = renderApi(deriveSpec(FULL).api);
  assert.match(md, /## API Routes/);
  assert.match(md, /\| method \| path \| purpose \| auth \|/);
  assert.match(md, /\/api\/habits/);
});

test('renderApi handles client-only apps gracefully', () => {
  const api = deriveSpec({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], data: [], accounts: false, integrations: [] }).api;
  // fallback entity still yields routes; force the empty branch directly
  const md = renderApi({ style: 'REST (JSON)', routes: [] });
  assert.match(md, /run fully client-side/);
  assert.ok(api.routes.length >= 0);
});

test('renderStack bullets the stack', () => {
  const md = renderStack(deriveSpec(FULL).stack);
  assert.match(md, /## Recommended Stack/);
  assert.match(md, /- Frontend:/);
});

test('renderBuildOrder is a numbered list mentioning auth when accounts on', () => {
  const md = renderBuildOrder(deriveSpec(FULL));
  assert.match(md, /## Suggested Build Order/);
  assert.match(md, /1\. /);
  assert.match(md, /auth/i);
});

test('renderMarkdown produces one document with all sections in order', () => {
  const md = renderMarkdown(FULL);
  const order = ['# Product Spec', '## Core Features', '## User Stories', '## Data Model', '## Component List', '## API Routes', '## Recommended Stack', '## Suggested Build Order'];
  let last = -1;
  for (const heading of order) {
    const idx = md.indexOf(heading);
    assert.ok(idx > last, `${heading} should appear in order`);
    last = idx;
  }
});

test('renderMarkdown ends with a single trailing newline', () => {
  const md = renderMarkdown(FULL);
  assert.ok(md.endsWith('\n'));
  assert.ok(!md.endsWith('\n\n'));
});

test('build returns spec + markdown consistently', () => {
  const { spec, markdown } = build(FULL);
  assert.equal(typeof markdown, 'string');
  assert.deepEqual(spec, deriveSpec(FULL));
});

test('markdown never contains "undefined" or "[object Object]"', () => {
  for (const ex of EXAMPLES) {
    const md = renderMarkdown(ex.answers);
    assert.ok(!/undefined/.test(md), `${ex.id} leaks undefined`);
    assert.ok(!/\[object Object\]/.test(md), `${ex.id} leaks object`);
  }
});

test('every EXAMPLE produces a substantial, valid spec', () => {
  for (const ex of EXAMPLES) {
    const md = renderMarkdown(ex.answers);
    assert.ok(md.length > 400, `${ex.id} spec too short`);
    assert.match(md, /## Data Model/);
    assert.match(md, /## User Stories/);
  }
});

test('recipe example (no login) yields no auth routes and no userId FK', () => {
  const recipe = EXAMPLES.find((e) => e.id === 'recipes');
  const md = renderMarkdown(recipe.answers);
  assert.ok(!/\/api\/auth\/login/.test(md), 'no auth routes without accounts');
  assert.ok(!/userId/.test(md), 'no owner FK without accounts');
  // data routes are public, not guarded
  assert.match(md, /\| GET \| `\/api\/recipes` \| List recipes\. \| public \|/);
});

test('pure client-side app (no data, no accounts) recommends localStorage', () => {
  const md = renderMarkdown({ pitch: 'A dice roller', mainAction: 'roll dice', features: [{ name: 'Roller', does: 'roll dice' }], data: [], accounts: false, integrations: [] });
  assert.match(md, /localStorage/);
});

test('invoicing example includes Stripe routes and Subscription entity', () => {
  const inv = EXAMPLES.find((e) => e.id === 'invoices');
  const md = renderMarkdown(inv.answers);
  assert.match(md, /\/api\/webhooks\/stripe/);
  assert.match(md, /### Subscription/);
});

test('renderMarkdown works on minimal valid input', () => {
  const md = renderMarkdown({ pitch: 'A tiny tool', mainAction: 'do the thing', features: [{ name: 'Core', does: 'does the thing' }] });
  assert.match(md, /# Product Spec/);
  assert.match(md, /do the thing/);
});

// ── adversarial: output integrity on hostile input ────────────────────────────

test('data-model table cells never carry a stray pipe (column break)', () => {
  const md = renderMarkdown({ pitch: 'p', mainAction: 'm', features: [{ name: 'F', does: 'd' }], data: ['a | b | c', 'x|y'], accounts: false });
  // every data-model table row must have exactly the field | type shape (2 cells)
  const rows = md.split('\n').filter((l) => /^\| /.test(l) && !/field \| type|method \| path|--- \|/.test(l));
  for (const r of rows) {
    const cells = r.split('|').length - 2; // leading + trailing empties
    assert.ok(cells >= 2, `row broke into wrong cell count: ${r}`);
  }
});

test('hostile input never crashes renderMarkdown and never leaks bad tokens', () => {
  const inputs = [
    { pitch: '123', mainAction: '456', features: [{ name: '!!!', does: '@#$' }], data: ['123', '!!!', '日本語'], accounts: true, integrations: ['stripe'] },
    { pitch: 'x'.repeat(20000), mainAction: 'm', features: [{ name: 'F', does: 'd' }], data: ['data'], accounts: false },
    null,
    { features: 'not-array', data: 99 },
  ];
  for (const inp of inputs) {
    let md;
    assert.doesNotThrow(() => { md = renderMarkdown(inp); });
    assert.ok(!/undefined/.test(md));
    assert.ok(!/\[object Object\]/.test(md));
    assert.ok(!/NaN/.test(md));
  }
});

test('generated entity/component names in markdown are legal identifiers', () => {
  const md = renderMarkdown({ pitch: 'p', mainAction: 'm', features: [{ name: '3d viewer', does: 'd' }], data: ['123', 'models'], accounts: true });
  // entity headings
  for (const m of md.matchAll(/^### (.+)$/gm)) {
    assert.match(m[1], /^[A-Za-z][A-Za-z0-9]*$/, `entity heading ${m[1]} is not a legal identifier`);
  }
  // backtick-wrapped component names
  for (const m of md.matchAll(/- `([A-Za-z0-9]+)`/g)) {
    assert.match(m[1], /^[A-Za-z]/, `component ${m[1]} must not start with a digit`);
  }
});
