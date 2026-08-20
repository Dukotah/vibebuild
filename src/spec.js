// spec.js — renders a derived spec (from derive.js) into a single Markdown
// document formatted to be pasted straight into an AI coding tool's opening
// context window (Cursor, Bolt, v0, Replit).
//
// Pure module: no DOM. Output is deterministic Markdown. The structure — a
// prompt preamble, then User Stories / Data Model / Component List / API Routes —
// is intentional: it front-loads the constraints an LLM needs to avoid
// hallucination loops.

import { deriveSpec } from './derive.js';
import { normalizeAnswers, isBlankFeature } from './model.js';
import {
  renderOperatingInstructions, renderNonGoals, renderDefinitionOfDone,
  renderQuickPrompt, TARGET_LABELS,
} from './prompt.js';

/** Small helper: bulletize a list of strings. */
function bullets(items) {
  return items.map((i) => `- ${i}`).join('\n');
}

/** Render the "what we're building" preamble the AI reads first. */
export function renderPreamble(answers) {
  const a = normalizeAnswers(answers);
  const label = TARGET_LABELS[a.target] || TARGET_LABELS.generic;
  const lines = [];
  lines.push('# Product Spec');
  lines.push('');
  lines.push(`> Paste this whole document into ${label} as the first message. It already tells the AI how to work — you do not need to add anything.`);
  lines.push('');
  lines.push(renderOperatingInstructions(a, { heading: true }));
  lines.push('');
  lines.push('## Overview');
  lines.push('');
  if (a.pitch) lines.push(`**What it is:** ${a.pitch}`);
  if (a.audience) lines.push(`**Who it is for:** ${a.audience}`);
  if (a.mainAction) lines.push(`**Primary action:** ${a.mainAction}`);
  lines.push(`**Accounts:** ${a.accounts ? 'Yes — users log in.' : 'No login required.'}`);
  lines.push(`**Deployment target:** ${a.deployment}`);
  if (a.integrations.length) lines.push(`**Integrations:** ${a.integrations.join(', ')}`);
  else lines.push('**Integrations:** none');
  return lines.join('\n');
}

/** Render the core features section. */
export function renderFeatures(answers) {
  const a = normalizeAnswers(answers);
  const real = a.features.filter((f) => !isBlankFeature(f));
  if (real.length === 0) return '';
  const lines = ['## Core Features', ''];
  real.forEach((f, i) => {
    lines.push(`${i + 1}. **${f.name || 'Feature ' + (i + 1)}**`);
    if (f.does) lines.push(`   - ${f.does}`);
    if (f.input) lines.push(`   - Input: ${f.input}`);
    if (f.output) lines.push(`   - Output: ${f.output}`);
  });
  return lines.join('\n');
}

/** Render user stories. */
export function renderStories(stories) {
  const lines = ['## User Stories', ''];
  if (!stories.length) {
    lines.push('_No stories derived — add a main action and features._');
    return lines.join('\n');
  }
  for (const s of stories) {
    lines.push(`- As a **${s.as}**, I want to ${s.want}, so that ${s.so}.`);
  }
  return lines.join('\n');
}

/** Render the data model as one code-fenced block per entity. */
export function renderDataModel(entities) {
  const lines = ['## Data Model', ''];
  if (!entities.length) {
    lines.push('_No entities._');
    return lines.join('\n');
  }
  for (const e of entities) {
    lines.push(`### ${e.name}`);
    if (e.note) lines.push(`_${e.note}_`);
    lines.push('');
    lines.push('| field | type |');
    lines.push('| --- | --- |');
    for (const f of e.fields) lines.push(`| ${f.name} | ${f.type} |`);
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}

/** Render the component list grouped by nothing (flat, with kind + note). */
export function renderComponents(components) {
  const lines = ['## Component List', ''];
  lines.push(`_Framework: **${components.framework}**_`);
  lines.push('');
  for (const c of components.components) {
    lines.push(`- \`${c.name}\` (${c.kind}) — ${c.note}`);
  }
  return lines.join('\n');
}

/** Render API routes as a table. */
export function renderApi(api) {
  const lines = ['## API Routes', ''];
  lines.push(`_Style: ${api.style}_`);
  lines.push('');
  if (!api.routes.length) {
    lines.push('_No server routes — this app can run fully client-side._');
    return lines.join('\n');
  }
  lines.push('| method | path | purpose | auth |');
  lines.push('| --- | --- | --- | --- |');
  for (const r of api.routes) {
    lines.push(`| ${r.method} | \`${r.path}\` | ${r.purpose} | ${r.auth ? 'required' : 'public'} |`);
  }
  return lines.join('\n');
}

/** Render the recommended stack. */
export function renderStack(stack) {
  const lines = ['## Recommended Stack', ''];
  lines.push(bullets(stack));
  return lines.join('\n');
}

/** Render the closing build-order guidance. */
export function renderBuildOrder(spec) {
  const lines = ['## Suggested Build Order', ''];
  const steps = [];
  steps.push('Scaffold the project and the data model / schema first.');
  if (spec.answers.accounts) steps.push('Add auth (signup, login, protected routes) before feature work.');
  steps.push('Build the primary action end-to-end (UI → API → DB) as a vertical slice.');
  steps.push('Layer in the remaining features one at a time.');
  if (spec.answers.integrations.length) {
    steps.push(`Wire integrations last: ${spec.answers.integrations.join(', ')}.`);
  }
  steps.push('Polish: empty states, loading states, error handling, and mobile layout.');
  steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  return lines.join('\n');
}

/**
 * Render the full Markdown spec from raw answers.
 * @param {object} answers raw or normalized answers
 * @returns {string} Markdown
 */
export function renderMarkdown(answers) {
  const spec = deriveSpec(answers);
  const sections = [
    renderPreamble(spec.answers),
    renderNonGoals(spec.answers),
    renderFeatures(spec.answers),
    renderStories(spec.stories),
    renderDataModel(spec.dataModel),
    renderComponents(spec.components),
    renderApi(spec.api),
    renderStack(spec.stack),
    renderDefinitionOfDone(spec.answers),
    renderBuildOrder(spec),
  ].filter(Boolean);
  return sections.join('\n\n') + '\n';
}

/**
 * Render the requested output. Two modes share the one derive engine:
 *   - 'quick' → a compact, single-block paste-ready build prompt
 *   - 'deep'  → the full structured spec document (data model, components, API)
 * Defaults to deep for backward compatibility.
 */
export function render(answers, mode = 'deep') {
  return mode === 'quick' ? renderQuickPrompt(answers) : renderMarkdown(answers);
}

/** Convenience: return both the derived object and its markdown. */
export function build(answers, mode = 'deep') {
  const spec = deriveSpec(answers);
  return { spec, markdown: render(answers, mode) };
}
