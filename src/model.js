// model.js — the question schema, answer shape, and validation/normalization.
// Pure module: no DOM, no browser globals. Safe to import under node.
//
// VibeBuild asks 10 questions about an app idea. This file is the single source
// of truth for what those questions are, what an "answer set" looks like, and how
// raw (possibly messy) user input is normalized before the deriver runs.

/**
 * @typedef {Object} Feature
 * @property {string} name    short feature name (e.g. "Bookmark saver")
 * @property {string} does    what it does in a sentence
 * @property {string} input   what the user gives it
 * @property {string} output  what it gives back
 */

/**
 * @typedef {Object} Answers
 * @property {string}  pitch         (Q1) one-sentence description of the app
 * @property {string}  audience      (Q2) who uses it
 * @property {string}  mainAction    (Q3) the main action a user takes
 * @property {Feature[]} features    (Q4-6) up to three core features
 * @property {boolean} accounts      (Q7) does it need user accounts
 * @property {string[]} data         (Q8) list of things it stores
 * @property {string[]} integrations (Q9) e.g. ["stripe","email"] or []
 * @property {string}  deployment    (Q10) "web" | "mobile" | "desktop"
 * @property {string[]} nonGoals      out-of-scope items ("No payroll", "No bank connections")
 * @property {string[]} doneWhen      definition-of-done / success criteria lines
 * @property {string}  target         AI builder target: cursor|bolt|lovable|replit|v0|claude|generic
 */

/** The 10-question script. Order is the form order. */
export const QUESTIONS = [
  { id: 'pitch', num: 1, label: 'What does your app do, in one sentence?', kind: 'text',
    placeholder: 'A habit tracker that nudges you when you break a streak.' },
  { id: 'audience', num: 2, label: 'Who uses it?', kind: 'text',
    placeholder: 'Busy people trying to build daily habits.' },
  { id: 'mainAction', num: 3, label: 'What is the ONE main action a user takes?', kind: 'text',
    placeholder: 'Check off a habit for today.' },
  { id: 'features', num: 4, label: 'Your three core features', kind: 'features' },
  { id: 'accounts', num: 7, label: 'Does it need user accounts / login?', kind: 'bool' },
  { id: 'data', num: 8, label: 'What data does it store? (one thing per line)', kind: 'list',
    placeholder: 'habits\ncheck-ins\nreminders' },
  { id: 'integrations', num: 9, label: 'Which integrations does it need?', kind: 'multi',
    options: ['stripe', 'email', 'auth', 'file-upload', 'maps', 'analytics', 'ai', 'none'] },
  { id: 'deployment', num: 10, label: 'Where does it run?', kind: 'choice',
    options: ['web', 'mobile', 'desktop'] },
];

/** Deployment targets we understand. */
export const DEPLOYMENTS = ['web', 'mobile', 'desktop'];

/** Integrations we can wire into the spec. "none" is a sentinel that clears the list. */
export const INTEGRATIONS = ['stripe', 'email', 'auth', 'file-upload', 'maps', 'analytics', 'ai'];

/** AI-builder targets we can tune the operating-instruction block for. */
export const TARGETS = ['generic', 'cursor', 'bolt', 'lovable', 'replit', 'v0', 'claude'];

/** The two output modes: a fast paste-ready prompt vs the deep spec document. */
export const MODES = ['quick', 'deep'];

/** A blank, valid answer set — the starting state for the form. */
export function emptyAnswers() {
  return {
    pitch: '',
    audience: '',
    mainAction: '',
    features: [
      { name: '', does: '', input: '', output: '' },
      { name: '', does: '', input: '', output: '' },
      { name: '', does: '', input: '', output: '' },
    ],
    accounts: false,
    data: [],
    integrations: [],
    deployment: 'web',
    nonGoals: [],
    doneWhen: [],
    target: 'generic',
  };
}

/** Collapse internal whitespace and trim. */
export function clean(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

/** Turn a possibly-multiline string OR array into a trimmed, de-duped, non-empty list. */
export function toList(v) {
  let raw;
  if (Array.isArray(v)) raw = v;
  else if (v == null) raw = [];
  // A non-array object would stringify to "[object Object]" — treat as empty.
  else if (typeof v === 'object') raw = [];
  else raw = String(v).split(/[\n,]/);
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const c = clean(item);
    if (!c) continue;
    const key = c.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

/** Coerce a value to a boolean, accepting the strings people actually type. */
export function toBool(v) {
  if (typeof v === 'boolean') return v;
  const s = String(v == null ? '' : v).trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === 'y' || s === '1' || s === 'on';
}

/** Normalize one feature object; empty features are represented but flagged by isBlank. */
export function normalizeFeature(f) {
  const src = f && typeof f === 'object' ? f : {};
  return {
    name: clean(src.name),
    does: clean(src.does),
    input: clean(src.input),
    output: clean(src.output),
  };
}

/** True when a feature carries no useful content. */
export function isBlankFeature(f) {
  return !f || (!f.name && !f.does && !f.input && !f.output);
}

/**
 * Normalize a raw answer object into a clean {@link Answers}.
 * Never throws; missing keys fall back to the empty defaults.
 */
export function normalizeAnswers(raw) {
  const base = emptyAnswers();
  const a = raw && typeof raw === 'object' ? raw : {};

  const integrations = toList(a.integrations)
    .map((s) => s.toLowerCase())
    .filter((s) => s !== 'none')
    .filter((s) => INTEGRATIONS.includes(s));

  let deployment = clean(a.deployment).toLowerCase();
  if (!DEPLOYMENTS.includes(deployment)) deployment = base.deployment;

  let target = clean(a.target).toLowerCase();
  if (!TARGETS.includes(target)) target = base.target;

  const features = (Array.isArray(a.features) ? a.features : base.features)
    .slice(0, 3)
    .map(normalizeFeature);
  while (features.length < 3) features.push(normalizeFeature({}));

  return {
    pitch: clean(a.pitch),
    audience: clean(a.audience),
    mainAction: clean(a.mainAction),
    features,
    accounts: toBool(a.accounts),
    data: toList(a.data),
    integrations: [...new Set(integrations)],
    deployment,
    nonGoals: toList(a.nonGoals),
    doneWhen: toList(a.doneWhen),
    target,
  };
}

/**
 * Validate a normalized answer set. Returns { ok, errors, warnings }.
 * errors block a good spec; warnings are hints that the spec will be thin.
 */
export function validate(answers) {
  const a = normalizeAnswers(answers);
  const errors = [];
  const warnings = [];

  if (!a.pitch) errors.push('Question 1 (one-sentence pitch) is required.');
  if (!a.mainAction) errors.push('Question 3 (main action) is required.');

  const realFeatures = a.features.filter((f) => !isBlankFeature(f));
  if (realFeatures.length === 0) errors.push('Add at least one core feature (Questions 4–6).');

  if (!a.audience) warnings.push('No audience given — user stories will use a generic "user".');
  if (a.data.length === 0) warnings.push('No stored data listed — the data model will be minimal.');
  if (a.nonGoals.length === 0) warnings.push('No non-goals named — the AI is free to over-build. Name what NOT to build.');
  for (const f of realFeatures) {
    if (f.name && !f.does) warnings.push(`Feature "${f.name}" has no description.`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * A running 0-100 completeness score with targeted nudges. Unlike validate()
 * (pass/fail), this gives the founder a live sense of how rich their spec is
 * and exactly what to add next. Deterministic; safe on any raw input.
 * Returns { score, nudges: [{ done, weight, label }] }.
 */
export function completeness(answers) {
  const a = normalizeAnswers(answers);
  const realFeatures = a.features.filter((f) => !isBlankFeature(f));
  const describedFeatures = realFeatures.filter((f) => f.does);

  const checks = [
    { weight: 18, done: !!a.pitch, label: 'Describe the app in one sentence' },
    { weight: 12, done: !!a.audience, label: 'Say who it is for (sharpens the user stories)' },
    { weight: 15, done: !!a.mainAction, label: 'Name the ONE main action a user takes' },
    { weight: 15, done: realFeatures.length >= 1, label: 'Add at least one core feature' },
    { weight: 8, done: realFeatures.length >= 2, label: 'Add a second feature for a fuller build' },
    { weight: 8, done: describedFeatures.length >= 1, label: 'Describe what a feature does, not just its name' },
    { weight: 12, done: a.data.length > 0, label: 'List stored data for a richer data model' },
    { weight: 12, done: a.nonGoals.length > 0, label: 'Name a non-goal to stop the AI over-building' },
  ];

  let earned = 0;
  let total = 0;
  const nudges = [];
  for (const c of checks) {
    total += c.weight;
    if (c.done) earned += c.weight;
    else nudges.push({ done: false, weight: c.weight, label: c.label });
  }
  // Small bonus signals — capped so score never exceeds 100.
  if (a.doneWhen.length > 0) earned += 4;
  if (a.integrations.length > 0) earned += 2;

  const score = Math.max(0, Math.min(100, Math.round((earned / total) * 100)));
  // Surface the highest-weight missing items first.
  nudges.sort((x, y) => y.weight - x.weight);
  return { score, nudges };
}
