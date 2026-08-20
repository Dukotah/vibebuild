// prompt.js — the engineered prompt-craft layer that sits on top of the derive
// engine. It supplies:
//   1. an engineered operating-instruction block (replaces the old one-liner),
//   2. a per-target tuning line (Cursor / Bolt / Lovable / Replit / v0 / Claude),
//   3. a hard non-goals / out-of-scope block (the highest-leverage anti-hallucination line),
//   4. a definition-of-done block,
//   5. a fast "quick" paste-ready prompt renderer that reuses deriveSpec().
//
// Pure module: no DOM, deterministic. Given the same answers it always produces
// the same text — which is what makes the output trustworthy to paste into an
// AI coding tool, and what makes it testable.

import { deriveSpec } from './derive.js';
import { normalizeAnswers, isBlankFeature } from './model.js';

/** Human labels for the AI-builder targets. */
export const TARGET_LABELS = {
  generic: 'your AI coding tool',
  cursor: 'Cursor',
  bolt: 'Bolt',
  lovable: 'Lovable',
  replit: 'Replit',
  v0: 'v0',
  claude: 'Claude Code',
};

/** One tuning line injected into the preamble, tailored to the chosen builder. */
const TARGET_TUNING = {
  generic: '',
  cursor: 'You are in Cursor: make precise multi-file edits and keep a running plan in your head before touching files.',
  bolt: 'You are in Bolt: scaffold a full-stack app that runs in-browser; prefer a single cohesive project over microservices.',
  lovable: 'You are in Lovable: build a clean React + Supabase app; use Supabase for auth, database, and storage.',
  replit: 'You are on Replit: use the Agent and the built-in database/hosting; keep the project runnable with one click.',
  v0: 'You are in v0: focus on polished, accessible React + Tailwind UI components first, then wire minimal logic.',
  claude: 'You are Claude Code in a terminal: run commands, create files, and verify each step by running the app or tests.',
};

/** Return the tuning line for a target, or '' when generic/unknown. */
export function targetTuning(target) {
  return TARGET_TUNING[target] || '';
}

/**
 * The engineered operating-instruction block the AI reads first. This replaces
 * VibeBuild's old single-sentence preamble: it converts the structured artifacts
 * into disciplined behavior (small steps, structure-first, stated stack, no
 * secrets, ask only when ambiguous, summarize how to run).
 * @param {object} answers raw or normalized answers
 * @param {object} [opts] { heading: boolean } — whether to emit the "## How to work" heading
 */
export function renderOperatingInstructions(answers, opts = {}) {
  const a = normalizeAnswers(answers);
  const lines = [];
  if (opts.heading) {
    lines.push('## How to work');
    lines.push('');
  }
  lines.push('You are an expert full-stack engineer. Build the app specified below by following these rules:');
  lines.push('');
  lines.push('- Work in small, verifiable steps. Do not dump the whole app at once.');
  lines.push('- Propose the file/folder structure first and wait for confirmation before writing code.');
  lines.push('- State your stack choice and one line of why, then stick to it.');
  lines.push('- Never put secrets, API keys, or credentials in the repo — use environment variables.');
  lines.push('- Build ONLY what this spec asks for. If something is not in the spec, ask before adding it.');
  lines.push('- Ask a clarifying question only when a requirement is genuinely ambiguous; otherwise make a reasonable, mainstream choice and state it.');
  lines.push('- When done, summarize what you built and exactly how to run it.');
  const tune = targetTuning(a.target);
  if (tune) lines.push(`- ${tune}`);
  return lines.join('\n');
}

/**
 * The hard non-goals / out-of-scope block. Emits the user's named non-goals
 * verbatim; when none are given it still emits the guardrail line so the AI
 * does not over-build. This is the single highest-leverage anti-hallucination
 * lever the rivals converge on.
 */
export function renderNonGoals(answers) {
  const a = normalizeAnswers(answers);
  const lines = ['## Out of Scope — do NOT build these', ''];
  if (a.nonGoals.length) {
    for (const g of a.nonGoals) lines.push(`- ${g}`);
    lines.push('');
    lines.push('If it is not in this spec, ask before adding it.');
  } else {
    lines.push('- (none named)');
    lines.push('');
    lines.push('Keep the MVP minimal. If something is not in this spec, ask before adding it.');
  }
  return lines.join('\n');
}

/** The definition-of-done / success-criteria block. Tells the AI when to stop. */
export function renderDefinitionOfDone(answers) {
  const a = normalizeAnswers(answers);
  const lines = ['## Definition of Done', ''];
  if (a.doneWhen.length) {
    for (const d of a.doneWhen) lines.push(`- ${d}`);
  } else {
    lines.push('- The primary action works end-to-end (UI → API → storage).');
    lines.push('- Every listed feature is usable, not stubbed.');
    lines.push('- The app runs locally with a documented command, with no secrets committed.');
  }
  return lines.join('\n');
}

/**
 * The fast paste-ready prompt (quick mode). Reuses the same derive engine as the
 * deep spec, but renders a compact, single-block prompt: operating instructions
 * + overview + features + non-goals + definition-of-done + recommended stack.
 * No data-model / component / API tables — that is what deep mode is for.
 * @returns {string} Markdown
 */
export function renderQuickPrompt(answers) {
  const spec = deriveSpec(answers);
  const a = spec.answers;
  const label = TARGET_LABELS[a.target] || TARGET_LABELS.generic;

  const parts = [];
  parts.push('# Build Prompt');
  parts.push('');
  parts.push(`> Paste this whole block into ${label} as your first message.`);
  parts.push('');
  parts.push(renderOperatingInstructions(a));
  parts.push('');

  const overview = ['## What we are building', ''];
  if (a.pitch) overview.push(`**App:** ${a.pitch}`);
  overview.push(`**Who it is for:** ${a.audience || 'general users'}`);
  if (a.mainAction) overview.push(`**Primary action:** ${a.mainAction}`);
  overview.push(`**Accounts:** ${a.accounts ? 'Yes — users log in.' : 'No login required.'}`);
  overview.push(`**Runs on:** ${a.deployment}`);
  overview.push(`**Integrations:** ${a.integrations.length ? a.integrations.join(', ') : 'none'}`);
  parts.push(overview.join('\n'));
  parts.push('');

  const real = a.features.filter((f) => !isBlankFeature(f));
  const feat = ['## Must-have features', ''];
  if (real.length) {
    real.forEach((f, i) => {
      const name = f.name || `Feature ${i + 1}`;
      feat.push(f.does ? `- **${name}** — ${f.does}` : `- **${name}**`);
    });
  } else {
    feat.push('- (list the core features here)');
  }
  parts.push(feat.join('\n'));
  parts.push('');

  parts.push(renderNonGoals(a));
  parts.push('');
  parts.push(renderDefinitionOfDone(a));
  parts.push('');

  const stack = ['## Recommended stack', ''];
  for (const s of spec.stack) stack.push(`- ${s}`);
  parts.push(stack.join('\n'));

  return parts.join('\n') + '\n';
}
