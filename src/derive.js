// derive.js — the engine. Turns a normalized Answers set into the four
// structured artifacts an AI coding tool needs in its opening context:
//   1. User Stories   2. Data Model (entities)   3. Component List   4. API Routes
//
// Pure module: deterministic, no DOM, no randomness. Given the same answers it
// always produces the same spec — which is what makes it testable and what makes
// the output trustworthy to paste into Cursor/Bolt/Replit.

import { normalizeAnswers, isBlankFeature } from './model.js';

// ── word helpers ──────────────────────────────────────────────────────────────

/** Naive-but-safe singularizer for turning "check-ins" → "check-in", "entries" → "entry". */
export function singularize(word) {
  const w = String(word || '').trim();
  if (!w) return w;
  if (/[^aeiou]ies$/i.test(w)) return w.replace(/ies$/i, 'y');
  if (/(s|x|z|ch|sh)es$/i.test(w)) return w.replace(/es$/i, '');
  if (/ses$/i.test(w)) return w.replace(/es$/i, 'is'); // analyses -> analysis
  if (/ss$/i.test(w)) return w;                        // class stays class
  if (/s$/i.test(w) && !/us$/i.test(w)) return w.replace(/s$/i, '');
  return w;
}

/** Pluralize for route paths: "habit" → "habits", "category" → "categories". */
export function pluralize(word) {
  const w = String(word || '').trim();
  if (!w) return w;
  if (/[^aeiou]y$/i.test(w)) return w.replace(/y$/i, 'ies');
  if (/(s|x|z|ch|sh)$/i.test(w)) return w + 'es';
  if (/s$/i.test(w)) return w;
  return w + 's';
}

/** PascalCase an arbitrary phrase: "check in log" → "CheckInLog".
 * Always yields a valid identifier prefix (starts with a letter) or '' if the
 * phrase carries no usable letters. A leading digit is prefixed so the result
 * is a legal class/entity name — "123" → "N123", "3d models" → "N3dModels". */
export function pascalCase(phrase) {
  const joined = String(phrase || '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
  if (!joined) return '';
  return /^[A-Za-z]/.test(joined) ? joined : 'N' + joined;
}

/** kebab-case a phrase for URL segments and file names. */
export function kebabCase(phrase) {
  return String(phrase || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .join('-')
    .toLowerCase();
}

/** Entity name for a stored-data label: "check-ins" → "CheckIn". */
export function entityName(label) {
  return pascalCase(singularize(label)) || 'Record';
}

/** Lowercase the first char: "CheckIn" → "checkIn" (for field names / roles). */
export function lowerFirst(s) {
  const w = String(s || '');
  return w ? w.charAt(0).toLowerCase() + w.slice(1) : w;
}

// ── field inference ─────────────────────────────────────────────────────────

/** Common field-name hints → a sensible type, so the data model isn't all strings. */
const FIELD_TYPE_HINTS = [
  [/(^|_)(id)$/i, 'string (uuid)'],
  [/(email)/i, 'string (email)'],
  [/(password|secret|token)/i, 'string (hashed)'],
  [/(url|link|website|avatar|image|photo)/i, 'string (url)'],
  [/(count|number|qty|quantity|amount|price|total|score|streak|age)/i, 'integer'],
  [/(is|has|done|active|enabled|paid|completed|public)/i, 'boolean'],
  [/(status|type|category|role|kind|state)/i, 'enum (string)'],
  [/(date|deadline|due|reminder|scheduled|(^|[a-z])At$|Time$|^time$)/i, 'datetime'],
  [/(description|body|notes|content|bio|message)/i, 'text'],
];

/** Infer a column type from a field name. Defaults to string. */
export function inferFieldType(field) {
  const f = String(field || '');
  for (const [re, type] of FIELD_TYPE_HINTS) if (re.test(f)) return type;
  return 'string';
}

// ── artifact builders ─────────────────────────────────────────────────────────

/**
 * Build user stories: one per feature plus lifecycle stories for accounts.
 * Each story: { as, want, so } → "As a X, I want to Y, so that Z."
 */
export function buildUserStories(answers) {
  const a = normalizeAnswers(answers);
  const role = a.audience ? lowerFirst(a.audience.replace(/^(a|an|the)\s+/i, '')) : 'user';
  const stories = [];

  if (a.mainAction) {
    stories.push({
      as: role,
      want: lowerFirst(a.mainAction),
      so: 'I get the core value of the app immediately',
    });
  }

  for (const f of a.features) {
    if (isBlankFeature(f)) continue;
    const want = f.does ? lowerFirst(f.does) : `use ${f.name}`;
    let so = 'it fits how I work';
    if (f.output) so = `I get ${lowerFirst(f.output)}`;
    stories.push({ as: role, want, so });
  }

  if (a.accounts) {
    stories.push({ as: 'new visitor', want: 'sign up and log in securely', so: 'my data is saved and private' });
    stories.push({ as: role, want: 'sign out and manage my account', so: 'I stay in control of my session and data' });
  }

  if (a.integrations.includes('stripe')) {
    stories.push({ as: role, want: 'pay / subscribe from inside the app', so: 'I can unlock paid features without leaving' });
  }
  if (a.integrations.includes('email')) {
    stories.push({ as: role, want: 'receive email notifications about important events', so: 'I stay informed even when the app is closed' });
  }
  if (a.integrations.includes('file-upload')) {
    stories.push({ as: role, want: 'upload files / images', so: 'I can attach my own content' });
  }

  return stories;
}

/**
 * Build the data model: one entity per stored-data label, plus a User entity
 * when accounts are needed and a Payment/Subscription entity for Stripe.
 * Each entity: { name, fields: [{name, type}], note }
 */
export function buildDataModel(answers) {
  const a = normalizeAnswers(answers);
  const entities = [];
  const names = new Set();

  const push = (e) => {
    if (names.has(e.name)) return;
    names.add(e.name);
    entities.push(e);
  };

  const owned = a.accounts; // when there are accounts, user-owned records get a userId FK

  if (a.accounts) {
    const fields = [
      { name: 'id', type: 'string (uuid)' },
      { name: 'email', type: 'string (email)' },
      { name: 'passwordHash', type: 'string (hashed)' },
      { name: 'createdAt', type: 'datetime' },
    ];
    push({ name: 'User', fields, note: 'Authenticated account. Owns the records below.' });
  }

  for (const label of a.data) {
    const name = entityName(label);
    if (name === 'User') continue; // already modeled
    const fields = [{ name: 'id', type: 'string (uuid)' }];
    // If the label is multi-word, treat the trailing words as hint fields.
    const words = kebabCase(label).split('-').filter(Boolean);
    if (words.length > 1) {
      for (const w of words.slice(0, -1)) {
        const fn = lowerFirst(pascalCase(w));
        if (fn && fn !== 'id') fields.push({ name: fn, type: inferFieldType(fn) });
      }
    }
    fields.push({ name: 'title', type: 'string' });
    fields.push({ name: 'createdAt', type: 'datetime' });
    if (owned) fields.push({ name: 'userId', type: 'string (uuid) → User.id' });
    push({ name, fields, note: `Derived from stored data: "${label}".` });
  }

  if (a.integrations.includes('stripe')) {
    const fields = [
      { name: 'id', type: 'string (uuid)' },
      { name: 'stripeCustomerId', type: 'string' },
      { name: 'plan', type: 'enum (string)' },
      { name: 'status', type: 'enum (string)' },
      { name: 'currentPeriodEnd', type: 'datetime' },
    ];
    if (owned) fields.push({ name: 'userId', type: 'string (uuid) → User.id' });
    push({ name: 'Subscription', fields, note: 'Billing state synced from Stripe webhooks.' });
  }

  if (entities.length === 0) {
    // Guarantee at least one entity derived from the pitch/main action.
    const name = entityName(a.mainAction.split(' ').pop() || 'item') || 'Item';
    push({
      name: name === 'User' ? 'Item' : name,
      fields: [
        { name: 'id', type: 'string (uuid)' },
        { name: 'title', type: 'string' },
        { name: 'createdAt', type: 'datetime' },
      ],
      note: 'Fallback entity — add stored-data answers (Q8) for a richer model.',
    });
  }

  return entities;
}

/**
 * Build a component tree appropriate to the deployment target.
 * Returns { framework, components: [{name, kind, note}] }.
 */
export function buildComponents(answers) {
  const a = normalizeAnswers(answers);
  const target = a.deployment;
  const framework =
    target === 'mobile' ? 'React Native / Expo' :
    target === 'desktop' ? 'Electron + React' :
    'React (web SPA)';

  const components = [];
  const add = (name, kind, note) => components.push({ name, kind, note });

  add('App', 'root', 'Router + global providers (theme, auth context).');
  if (a.accounts) {
    add('AuthProvider', 'context', 'Holds session, exposes login/logout/signup.');
    add('LoginPage', 'page', 'Email + password sign-in form.');
    add('SignupPage', 'page', 'New account creation.');
  }
  add('HomePage', 'page', a.pitch || 'Landing / dashboard.');

  const dataEntities = buildDataModel(a);
  for (const e of dataEntities) {
    if (e.name === 'User' || e.name === 'Subscription') continue;
    add(`${e.name}List`, 'component', `Lists ${pluralize(lowerFirst(e.name))}.`);
    add(`${e.name}Form`, 'component', `Create / edit a ${lowerFirst(e.name)}.`);
    add(`${e.name}Card`, 'component', `Single ${lowerFirst(e.name)} in the list.`);
  }

  let featureIdx = 0;
  for (const f of a.features) {
    if (isBlankFeature(f) || !f.name) continue;
    featureIdx += 1;
    const prefix = pascalCase(f.name) || `Feature${featureIdx}`;
    add(`${prefix}Panel`, 'feature', f.does || `Feature: ${f.name}.`);
  }

  if (a.integrations.includes('stripe')) add('CheckoutButton', 'integration', 'Starts a Stripe Checkout session.');
  if (a.integrations.includes('file-upload')) add('FileUploader', 'integration', 'Drag-and-drop upload with progress.');
  if (a.integrations.includes('maps')) add('MapView', 'integration', 'Renders a map with markers.');

  add('NavBar', 'layout', 'Top navigation; shows account menu when logged in.');

  return { framework, components };
}

/**
 * Build the API surface. REST routes per data entity (CRUD), auth routes when
 * accounts are on, and integration webhooks/endpoints. Returns
 * { style, routes: [{method, path, purpose, auth}] }.
 */
export function buildApiRoutes(answers) {
  const a = normalizeAnswers(answers);
  const routes = [];
  const add = (method, path, purpose, auth = false) => routes.push({ method, path, purpose, auth });

  if (a.accounts) {
    add('POST', '/api/auth/signup', 'Create an account.', false);
    add('POST', '/api/auth/login', 'Authenticate and issue a session/JWT.', false);
    add('POST', '/api/auth/logout', 'End the session.', true);
    add('GET', '/api/auth/me', 'Return the current user.', true);
  }

  const entities = buildDataModel(a);
  for (const e of entities) {
    if (e.name === 'User' || e.name === 'Subscription') continue;
    const seg = pluralize(kebabCase(e.name));
    const guarded = a.accounts;
    add('GET', `/api/${seg}`, `List ${pluralize(lowerFirst(e.name))}.`, guarded);
    add('POST', `/api/${seg}`, `Create a ${lowerFirst(e.name)}.`, guarded);
    add('GET', `/api/${seg}/:id`, `Read one ${lowerFirst(e.name)}.`, guarded);
    add('PATCH', `/api/${seg}/:id`, `Update a ${lowerFirst(e.name)}.`, guarded);
    add('DELETE', `/api/${seg}/:id`, `Delete a ${lowerFirst(e.name)}.`, guarded);
  }

  if (a.integrations.includes('stripe')) {
    add('POST', '/api/checkout', 'Create a Stripe Checkout session.', a.accounts);
    add('POST', '/api/webhooks/stripe', 'Handle Stripe subscription events.', false);
  }
  if (a.integrations.includes('email')) {
    add('POST', '/api/notify', 'Queue/send a transactional email.', a.accounts);
  }
  if (a.integrations.includes('file-upload')) {
    add('POST', '/api/uploads', 'Get a signed upload URL / accept a file.', a.accounts);
  }
  if (a.integrations.includes('ai')) {
    add('POST', '/api/ai/generate', 'Proxy a prompt to the AI provider (server-side key).', a.accounts);
  }

  return { style: 'REST (JSON)', routes };
}

/** Build the full derived spec object from raw answers. */
export function deriveSpec(answers) {
  const a = normalizeAnswers(answers);
  return {
    answers: a,
    stories: buildUserStories(a),
    dataModel: buildDataModel(a),
    components: buildComponents(a),
    api: buildApiRoutes(a),
    stack: recommendStack(a),
  };
}

/** Recommend a plausible, opinionated stack tailored to the answers. */
export function recommendStack(answers) {
  const a = normalizeAnswers(answers);
  const stack = [];
  if (a.deployment === 'mobile') stack.push('Frontend: React Native (Expo)');
  else if (a.deployment === 'desktop') stack.push('Frontend: Electron + React + Vite');
  else stack.push('Frontend: React + Vite + TypeScript');

  // Server needs are driven by real requirements, not just "has data" — a
  // read-only or single-user data app can live entirely in localStorage.
  const serverIntegrations = ['stripe', 'email', 'auth', 'file-upload', 'ai'];
  const needsServer =
    a.accounts || a.integrations.some((i) => serverIntegrations.includes(i));
  const target = a.target;

  if (needsServer) {
    if (target === 'lovable' || target === 'replit') {
      // These builders ship an opinionated managed backend; recommend it.
      stack.push(
        target === 'lovable'
          ? 'Backend + DB: Supabase (Postgres) with Row-Level Security for per-user data'
          : 'Backend + DB: Replit built-in database + server (or Supabase if you need SQL)',
      );
    } else {
      stack.push('Backend: Node + Express (or Next.js API routes)');
      stack.push('Database: PostgreSQL via Prisma (or Supabase for a managed option)');
    }
  } else if (a.data.length > 0) {
    // Has data to store but no accounts/integrations: keep it dead simple.
    stack.push('Backend: none needed — persist locally with localStorage (or IndexedDB if data grows)');
  } else {
    stack.push('Backend: none needed — pure client-side; persist any UI state to localStorage');
  }
  if (a.accounts) {
    stack.push(
      target === 'lovable'
        ? 'Auth: Supabase Auth'
        : 'Auth: JWT sessions (or Clerk / Auth.js / Supabase Auth)',
    );
  }
  if (a.integrations.includes('stripe')) stack.push('Payments: Stripe Checkout + webhooks');
  if (a.integrations.includes('email')) stack.push('Email: Resend or Postmark');
  if (a.integrations.includes('file-upload')) stack.push('Storage: S3-compatible bucket + signed URLs');
  if (a.integrations.includes('ai')) stack.push('AI: server-side provider call (never expose the key client-side)');
  return stack;
}
