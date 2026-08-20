// app.js — thin DOM glue. All real logic lives in the pure modules it imports.
// User input is only ever inserted via textContent, so there is no XSS surface.

import {
  emptyAnswers, normalizeAnswers, INTEGRATIONS, DEPLOYMENTS, TARGETS, MODES,
  validate, completeness,
} from './model.js';
import { render } from './spec.js';
import { TILES, SEEDS, applyTiles, seedAnswers } from './seeds.js';
import { EXAMPLES } from '../data/examples.js';

const $ = (id) => document.getElementById(id);

const STORAGE_KEY = 'vibebuild:v1';
let mode = 'quick';

// ── read the form into a raw answers object ─────────────────────────────────
function readForm() {
  const features = [0, 1, 2].map((i) => ({
    name: $(`f${i}-name`).value,
    does: $(`f${i}-does`).value,
    input: $(`f${i}-input`).value,
    output: $(`f${i}-output`).value,
  }));
  const integrations = INTEGRATIONS.filter((k) => $(`int-${k}`)?.checked);
  const deployment = DEPLOYMENTS.find((d) => $(`dep-${d}`)?.checked) || 'web';
  return {
    pitch: $('pitch').value,
    audience: $('audience').value,
    mainAction: $('mainAction').value,
    features,
    accounts: $('accounts').checked,
    data: $('data').value,
    integrations,
    deployment,
    nonGoals: $('nonGoals').value,
    doneWhen: $('doneWhen').value,
    target: $('target').value,
  };
}

// ── write an answers object back into the form ──────────────────────────────
function writeForm(a) {
  $('pitch').value = a.pitch || '';
  $('audience').value = a.audience || '';
  $('mainAction').value = a.mainAction || '';
  [0, 1, 2].forEach((i) => {
    const f = a.features?.[i] || {};
    $(`f${i}-name`).value = f.name || '';
    $(`f${i}-does`).value = f.does || '';
    $(`f${i}-input`).value = f.input || '';
    $(`f${i}-output`).value = f.output || '';
  });
  $('accounts').checked = !!a.accounts;
  $('data').value = Array.isArray(a.data) ? a.data.join('\n') : (a.data || '');
  const ints = (a.integrations || []).map((s) => String(s).toLowerCase());
  INTEGRATIONS.forEach((k) => { const el = $(`int-${k}`); if (el) el.checked = ints.includes(k); });
  const dep = DEPLOYMENTS.includes(a.deployment) ? a.deployment : 'web';
  DEPLOYMENTS.forEach((d) => { const el = $(`dep-${d}`); if (el) el.checked = d === dep; });
  $('nonGoals').value = Array.isArray(a.nonGoals) ? a.nonGoals.join('\n') : (a.nonGoals || '');
  $('doneWhen').value = Array.isArray(a.doneWhen) ? a.doneWhen.join('\n') : (a.doneWhen || '');
  $('target').value = TARGETS.includes(a.target) ? a.target : 'generic';
  syncVisualStates();
}

// keep chip / segment visual state in sync with the underlying inputs
function syncVisualStates() {
  document.querySelectorAll('.chip').forEach((chip) => {
    const input = chip.querySelector('input');
    chip.classList.toggle('checked', !!input?.checked);
  });
  document.querySelectorAll('.seg label').forEach((lab) => {
    const input = document.getElementById(lab.htmlFor);
    lab.classList.toggle('checked', !!input?.checked);
  });
}

// ── persistence ─────────────────────────────────────────────────────────────
function persist() {
  try {
    const payload = JSON.stringify({ mode, answers: normalizeAnswers(readForm()) });
    localStorage.setItem(STORAGE_KEY, payload);
  } catch { /* storage full or blocked — non-fatal */ }
}

function restore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (saved && MODES.includes(saved.mode)) mode = saved.mode;
    if (saved && saved.answers) { writeForm(saved.answers); return true; }
  } catch { /* corrupt draft — ignore */ }
  return false;
}

// ── completeness meter ──────────────────────────────────────────────────────
function updateMeter(answers) {
  const { score, nudges } = completeness(answers);
  $('meterScore').firstChild.textContent = String(score);
  const fill = $('meterFill');
  fill.style.width = `${score}%`;
  fill.dataset.level = score >= 80 ? 'high' : score >= 45 ? 'mid' : 'low';

  const ul = $('nudges');
  ul.textContent = '';
  // Show the top few highest-leverage missing items.
  nudges.slice(0, 3).forEach((n) => {
    const li = document.createElement('li');
    li.textContent = n.label;
    ul.appendChild(li);
  });
}

// ── generate + render (live) ────────────────────────────────────────────────
function generate() {
  const answers = readForm();
  updateMeter(answers);

  const v = validate(answers);
  const msgs = $('messages');
  msgs.textContent = '';
  for (const e of v.errors) msgs.appendChild(msg('error', e));
  for (const w of v.warnings) msgs.appendChild(msg('warn', w));

  const out = $('output');
  if (!v.ok) {
    out.textContent = 'Add the required questions above (pitch, main action, one feature) and your ' +
      (mode === 'quick' ? 'build prompt' : 'spec') + ' appears here.';
    out.classList.add('empty');
    $('copyBtn').disabled = true;
    return;
  }
  out.textContent = render(answers, mode);
  out.classList.remove('empty');
  $('copyBtn').disabled = false;
  $('copyNote').textContent = '';
}

// Debounced live update: regenerate + persist on every input change.
let liveTimer = null;
function onInput() {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => { generate(); persist(); }, 120);
}

function msg(kind, text) {
  const li = document.createElement('li');
  li.className = kind;
  li.textContent = text;
  return li;
}

// ── mode toggle ─────────────────────────────────────────────────────────────
function setMode(next) {
  if (!MODES.includes(next)) return;
  mode = next;
  ['quick', 'deep'].forEach((m) => {
    const btn = $(`mode-${m}`);
    const on = m === mode;
    btn.classList.toggle('checked', on);
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
  });
  $('outputSub').textContent = mode === 'quick'
    ? 'A compact paste-ready build prompt. Updates as you type.'
    : 'A full structured spec: data model, CRUD API, components. Updates as you type.';
  $('downloadBtn').textContent = mode === 'quick' ? 'Download .md' : 'Download .md';
  generate();
  persist();
}

// ── copy + download ─────────────────────────────────────────────────────────
async function copySpec() {
  const text = $('output').textContent;
  try {
    await navigator.clipboard.writeText(text);
    $('copyNote').textContent = 'Copied — paste it into your AI coding tool.';
  } catch {
    $('copyNote').textContent = 'Copy failed — select the text and copy manually.';
  }
}

function downloadSpec() {
  const text = $('output').textContent;
  const blob = new Blob([text], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = mode === 'quick' ? 'BUILD-PROMPT.md' : 'SPEC.md';
  a.click();
  URL.revokeObjectURL(url);
}

// ── feature tiles ───────────────────────────────────────────────────────────
function mountTiles() {
  const host = $('tiles');
  TILES.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile';
    b.textContent = t.label;
    b.title = t.feature.does;
    b.addEventListener('click', () => {
      const next = applyTiles(readForm(), [t.id]);
      writeForm(next);
      b.classList.add('flash');
      setTimeout(() => b.classList.remove('flash'), 400);
      generate();
      persist();
    });
    host.appendChild(b);
  });
}

// ── app-category seeds ──────────────────────────────────────────────────────
function mountSeeds() {
  const host = $('seeds');
  Object.entries(SEEDS).forEach(([id, seed]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seed';
    b.textContent = seed.label;
    b.addEventListener('click', () => {
      writeForm(seedAnswers(id));
      generate();
      persist();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    host.appendChild(b);
  });
}

// ── worked examples ─────────────────────────────────────────────────────────
function mountExamples() {
  const bar = $('examples');
  EXAMPLES.forEach((ex) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = ex.label;
    b.addEventListener('click', () => {
      writeForm(ex.answers);
      generate();
      persist();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    bar.appendChild(b);
  });
}

function clearDraft() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  writeForm(emptyAnswers());
  generate();
}

// ── wire up ─────────────────────────────────────────────────────────────────
function init() {
  mountSeeds();
  mountExamples();
  mountTiles();

  $('mode-quick').addEventListener('click', () => setMode('quick'));
  $('mode-deep').addEventListener('click', () => setMode('deep'));
  $('generateBtn').addEventListener('click', () => { generate(); persist(); });
  $('clearBtn').addEventListener('click', clearDraft);
  $('copyBtn').addEventListener('click', copySpec);
  $('downloadBtn').addEventListener('click', downloadSpec);

  // Live: any text/textarea/select/checkbox/radio change re-renders + saves.
  document.querySelectorAll('input, textarea, select').forEach((el) => {
    const ev = el.type === 'checkbox' || el.type === 'radio' || el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(ev, onInput);
  });
  document.querySelectorAll('.chip input, .seg input, #accounts').forEach((el) =>
    el.addEventListener('change', syncVisualStates));

  restore();
  setMode(mode);      // paints toggle + triggers first generate()
  syncVisualStates();
}

document.addEventListener('DOMContentLoaded', init);
