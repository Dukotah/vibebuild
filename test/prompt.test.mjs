import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  renderOperatingInstructions, renderNonGoals, renderDefinitionOfDone,
  renderQuickPrompt, targetTuning, TARGET_LABELS,
} from '../src/prompt.js';
import { render, build, renderMarkdown } from '../src/spec.js';
import { EXAMPLES } from '../data/examples.js';

const FULL = EXAMPLES[0].answers; // habit tracker

// ── operating-instruction block ───────────────────────────────────────────────

test('operating instructions cover all the anti-hallucination levers', () => {
  const md = renderOperatingInstructions(FULL);
  assert.match(md, /small, verifiable steps/);
  assert.match(md, /file\/folder structure first/);
  assert.match(md, /State your stack choice/);
  assert.match(md, /Never put secrets/i);
  assert.match(md, /ask before adding it/i);
  assert.match(md, /clarifying question only when/i);
  assert.match(md, /summarize what you built/i);
});

test('operating instructions emit an optional heading', () => {
  assert.match(renderOperatingInstructions(FULL, { heading: true }), /## How to work/);
  assert.ok(!/## How to work/.test(renderOperatingInstructions(FULL)));
});

test('operating instructions add a per-target tuning line only when non-generic', () => {
  const generic = renderOperatingInstructions({ ...FULL, target: 'generic' });
  const cursor = renderOperatingInstructions({ ...FULL, target: 'cursor' });
  assert.ok(cursor.length > generic.length);
  assert.match(cursor, /Cursor/);
});

test('targetTuning returns a string per known target and empty for generic/unknown', () => {
  assert.equal(targetTuning('generic'), '');
  assert.equal(targetTuning('nonsense'), '');
  for (const t of ['cursor', 'bolt', 'lovable', 'replit', 'v0', 'claude']) {
    assert.ok(targetTuning(t).length > 0, `${t} should tune`);
  }
});

// ── non-goals block ───────────────────────────────────────────────────────────

test('renderNonGoals emits named non-goals verbatim', () => {
  const md = renderNonGoals({ ...FULL, nonGoals: ['No payroll processing', 'No bank connections in v1'] });
  assert.match(md, /## Out of Scope — do NOT build these/);
  assert.match(md, /- No payroll processing/);
  assert.match(md, /- No bank connections in v1/);
  assert.match(md, /ask before adding it/i);
});

test('renderNonGoals still emits the guardrail when none are named', () => {
  const md = renderNonGoals({ ...FULL, nonGoals: [] });
  assert.match(md, /## Out of Scope/);
  assert.match(md, /Keep the MVP minimal/);
  assert.match(md, /ask before adding it/i);
});

// ── definition of done ────────────────────────────────────────────────────────

test('renderDefinitionOfDone uses supplied criteria when present', () => {
  const md = renderDefinitionOfDone({ ...FULL, doneWhen: ['A user can complete a purchase'] });
  assert.match(md, /## Definition of Done/);
  assert.match(md, /- A user can complete a purchase/);
});

test('renderDefinitionOfDone falls back to sensible defaults', () => {
  const md = renderDefinitionOfDone({ ...FULL, doneWhen: [] });
  assert.match(md, /primary action works end-to-end/);
  assert.match(md, /no secrets committed/);
});

// ── quick prompt mode ─────────────────────────────────────────────────────────

test('quick prompt is compact: instructions + overview + features + non-goals + DoD + stack', () => {
  const md = renderQuickPrompt(FULL);
  assert.match(md, /# Build Prompt/);
  assert.match(md, /## What we are building/);
  assert.match(md, /## Must-have features/);
  assert.match(md, /## Out of Scope/);
  assert.match(md, /## Definition of Done/);
  assert.match(md, /## Recommended stack/);
  // quick mode omits the heavy structural tables
  assert.ok(!/## Data Model/.test(md));
  assert.ok(!/## API Routes/.test(md));
  assert.ok(!/## Component List/.test(md));
});

test('quick prompt names the chosen target in the paste instruction', () => {
  const md = renderQuickPrompt({ ...FULL, target: 'bolt' });
  assert.match(md, new RegExp(TARGET_LABELS.bolt));
});

test('quick prompt lists each real feature and skips blanks', () => {
  const md = renderQuickPrompt(EXAMPLES.find((e) => e.id === 'recipes').answers);
  assert.match(md, /Recipe cards/);
  assert.match(md, /Search/);
  // blank third feature must not leak an empty bullet
  assert.ok(!/- \*\*\*\*/.test(md));
});

test('quick prompt reuses the derive engine stack (deterministic)', () => {
  assert.equal(renderQuickPrompt(FULL), renderQuickPrompt(FULL));
});

test('quick prompt ends with exactly one trailing newline', () => {
  const md = renderQuickPrompt(FULL);
  assert.ok(md.endsWith('\n'));
  assert.ok(!md.endsWith('\n\n'));
});

// ── render() / build() mode switch ────────────────────────────────────────────

test('render() defaults to the deep spec and honors quick mode', () => {
  assert.equal(render(FULL), renderMarkdown(FULL));
  assert.equal(render(FULL, 'deep'), renderMarkdown(FULL));
  assert.equal(render(FULL, 'quick'), renderQuickPrompt(FULL));
});

test('build() carries the mode through to markdown', () => {
  const q = build(FULL, 'quick');
  assert.equal(q.markdown, renderQuickPrompt(FULL));
  assert.match(q.markdown, /# Build Prompt/);
});

// ── deep spec now contains the new blocks ─────────────────────────────────────

test('deep spec injects the non-goals block near the top and DoD near the end', () => {
  const md = renderMarkdown({ ...FULL, nonGoals: ['No social feed'], doneWhen: ['Streaks persist across reload'] });
  const outIdx = md.indexOf('## Out of Scope');
  const featIdx = md.indexOf('## Core Features');
  const dodIdx = md.indexOf('## Definition of Done');
  const buildIdx = md.indexOf('## Suggested Build Order');
  assert.ok(outIdx > 0 && featIdx > outIdx, 'non-goals appear before features');
  assert.ok(dodIdx > 0 && buildIdx > dodIdx, 'DoD appears before build order');
  assert.match(md, /No social feed/);
  assert.match(md, /Streaks persist across reload/);
});

// ── integrity across all examples in both modes ───────────────────────────────

test('both modes never leak undefined / [object Object] / NaN across all examples', () => {
  for (const ex of EXAMPLES) {
    for (const mode of ['quick', 'deep']) {
      const md = render(ex.answers, mode);
      assert.ok(!/undefined/.test(md), `${ex.id}/${mode} leaks undefined`);
      assert.ok(!/\[object Object\]/.test(md), `${ex.id}/${mode} leaks object`);
      assert.ok(!/NaN/.test(md), `${ex.id}/${mode} leaks NaN`);
    }
  }
});

test('quick mode survives hostile input without throwing', () => {
  const inputs = [
    null,
    { features: 'not-array', data: 99, nonGoals: 5, doneWhen: {}, target: 42 },
    { pitch: 'x'.repeat(9000), mainAction: 'm', features: [{ name: 'F', does: 'd' }] },
  ];
  for (const inp of inputs) {
    let md;
    assert.doesNotThrow(() => { md = renderQuickPrompt(inp); });
    assert.ok(!/undefined|\[object Object\]|NaN/.test(md));
  }
});
