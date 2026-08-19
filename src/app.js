// app.js — thin DOM glue. All real logic lives in the pure modules it imports.
// User input is only ever inserted via textContent, so there is no XSS surface.

import { emptyAnswers, INTEGRATIONS, DEPLOYMENTS, validate } from './model.js';
import { renderMarkdown } from './spec.js';
import { EXAMPLES } from '../data/examples.js';

const $ = (id) => document.getElementById(id);

let state = emptyAnswers();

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

// ── generate + render ───────────────────────────────────────────────────────
function generate() {
  state = readForm();
  const v = validate(state);
  const msgs = $('messages');
  msgs.textContent = '';
  for (const e of v.errors) msgs.appendChild(msg('error', e));
  for (const w of v.warnings) msgs.appendChild(msg('warn', w));

  const out = $('output');
  if (!v.ok) {
    out.textContent = 'Fix the required questions above, then generate your spec.';
    out.classList.add('empty');
    $('copyBtn').disabled = true;
    return;
  }
  const md = renderMarkdown(state);
  out.textContent = md;
  out.classList.remove('empty');
  $('copyBtn').disabled = false;
  $('copyNote').textContent = '';
}

function msg(kind, text) {
  const li = document.createElement('li');
  li.className = kind;
  li.textContent = text;
  return li;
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
  a.download = 'SPEC.md';
  a.click();
  URL.revokeObjectURL(url);
}

// ── examples ────────────────────────────────────────────────────────────────
function mountExamples() {
  const bar = $('examples');
  EXAMPLES.forEach((ex) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = ex.label;
    b.addEventListener('click', () => { writeForm(ex.answers); generate(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    bar.appendChild(b);
  });
}

// ── wire up ─────────────────────────────────────────────────────────────────
function init() {
  mountExamples();
  $('generateBtn').addEventListener('click', generate);
  $('copyBtn').addEventListener('click', copySpec);
  $('downloadBtn').addEventListener('click', downloadSpec);
  document.querySelectorAll('.chip input, .seg input, #accounts').forEach((el) =>
    el.addEventListener('change', syncVisualStates));
  syncVisualStates();
}

document.addEventListener('DOMContentLoaded', init);
