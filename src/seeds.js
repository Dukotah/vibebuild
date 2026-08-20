// seeds.js — curated feature tiles and app-category seeds that cut input
// friction. A non-technical founder came to VibeBuild precisely because they
// cannot articulate structure; a bare feature name ("payments") is thin, but a
// tile carries an implied-behavior spec line ("Stripe checkout + webhooks +
// billing page") the derive engine can actually use.
//
// Pure data + tiny pure helpers: no DOM, no browser globals. Importable under
// node so the behavior is directly testable.

import { emptyAnswers, INTEGRATIONS } from './model.js';

/**
 * Curated feature tiles. Each tile expands to a VibeBuild {@link Feature}
 * ({ name, does, input, output }) so the derive engine gets the implied behavior,
 * not just a label. Some tiles also imply integrations/accounts/stored data,
 * which {@link applyTiles} folds into the answer set.
 *
 * @typedef {Object} Tile
 * @property {string}   id
 * @property {string}   label      short UI label
 * @property {string}   category   grouping for the UI
 * @property {Feature}  feature    the implied feature spec line
 * @property {string[]} [integrations] integrations this tile implies
 * @property {boolean}  [accounts] true if the tile only makes sense with login
 * @property {string[]} [data]     stored-data labels this tile implies
 */
export const TILES = [
  {
    id: 'auth',
    label: 'Accounts & login',
    category: 'Foundations',
    feature: {
      name: 'Accounts & login',
      does: 'Let users sign up, log in, log out, and stay signed in across sessions',
      input: 'email + password (or an OAuth provider)',
      output: 'a private, per-user session',
    },
    accounts: true,
    data: ['users'],
  },
  {
    id: 'profiles',
    label: 'User profiles',
    category: 'Foundations',
    feature: {
      name: 'User profiles',
      does: 'Give each user an editable profile others can view where appropriate',
      input: 'display name, avatar, bio',
      output: 'a public/private profile page',
    },
    accounts: true,
    data: ['profiles'],
  },
  {
    id: 'roles',
    label: 'Roles & permissions',
    category: 'Foundations',
    feature: {
      name: 'Roles & permissions',
      does: 'Gate actions by role (e.g. admin vs member) and deny unauthorized users clearly',
      input: 'a user role',
      output: 'allowed or denied actions',
    },
    accounts: true,
  },
  {
    id: 'crud',
    label: 'Create / edit / delete',
    category: 'Core data',
    feature: {
      name: 'Manage records',
      does: 'Create, list, view, edit, and delete the core records with validation and a confirm on delete',
      input: 'a record form',
      output: 'a saved, editable record',
    },
    data: ['records'],
  },
  {
    id: 'search',
    label: 'Search & filtering',
    category: 'Core data',
    feature: {
      name: 'Search & filtering',
      does: 'Full-text search plus filter/sort controls that update results without a full reload',
      input: 'a search term and filters',
      output: 'a matching, sorted list',
    },
  },
  {
    id: 'upload',
    label: 'File / image upload',
    category: 'Core data',
    feature: {
      name: 'File upload',
      does: 'Let users upload files or images with type/size validation, stored via object storage',
      input: 'a file or image',
      output: 'a stored file at a stable URL',
    },
    integrations: ['file-upload'],
  },
  {
    id: 'realtime',
    label: 'Real-time updates',
    category: 'Core data',
    feature: {
      name: 'Real-time updates',
      does: 'Push live updates so one user’s changes appear to others without a manual refresh',
      input: 'a change event',
      output: 'a synced view for every viewer',
    },
  },
  {
    id: 'payments',
    label: 'Payments / subscriptions',
    category: 'Money',
    feature: {
      name: 'Payments',
      does: 'Take payment via Stripe Checkout, handle webhooks for status, and show a billing page',
      input: 'a plan or cart',
      output: 'a completed payment and updated billing state',
    },
    integrations: ['stripe'],
    accounts: true,
    data: ['payments'],
  },
  {
    id: 'plans',
    label: 'Free / paid tiers',
    category: 'Money',
    feature: {
      name: 'Plan tiers',
      does: 'Gate features by plan entitlement, enforced on the server not just the UI',
      input: 'the user’s plan',
      output: 'feature access matching the plan',
    },
    integrations: ['stripe'],
    accounts: true,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    category: 'Engagement',
    feature: {
      name: 'Notifications',
      does: 'Send in-app and email notifications for key events with per-user opt-out preferences',
      input: 'an app event',
      output: 'a delivered notification',
    },
    integrations: ['email'],
  },
  {
    id: 'email',
    label: 'Transactional email',
    category: 'Engagement',
    feature: {
      name: 'Transactional email',
      does: 'Send welcome, password-reset, and receipt emails via a provider like Resend or Postmark',
      input: 'a triggering event',
      output: 'a sent email',
    },
    integrations: ['email'],
  },
  {
    id: 'dashboard',
    label: 'Dashboard / analytics',
    category: 'Engagement',
    feature: {
      name: 'Dashboard',
      does: 'Summarize the user’s key numbers with at least one chart and a few headline metrics',
      input: 'the user’s data',
      output: 'a dashboard with charts',
    },
  },
  {
    id: 'admin',
    label: 'Admin panel',
    category: 'Operations',
    feature: {
      name: 'Admin panel',
      does: 'An admin-only area to view users, moderate content, and take support actions',
      input: 'an admin action',
      output: 'a moderated system',
    },
    accounts: true,
  },
  {
    id: 'export',
    label: 'Data export (CSV/PDF)',
    category: 'Operations',
    feature: {
      name: 'Data export',
      does: 'Let users export their data to CSV and/or a printable PDF',
      input: 'a selection of records',
      output: 'a downloadable CSV/PDF file',
    },
  },
  {
    id: 'ai',
    label: 'AI / LLM feature',
    category: 'Smarts',
    feature: {
      name: 'AI assistant',
      does: 'An AI feature (chat, summarize, generate) backed by an LLM API with server-side keys and rate limiting',
      input: 'a user prompt',
      output: 'an AI-generated response',
    },
    integrations: ['ai'],
  },
  {
    id: 'chat',
    label: 'Messaging / chat',
    category: 'Smarts',
    feature: {
      name: 'Messaging',
      does: 'Direct or group messaging between users with history and unread indicators',
      input: 'a message',
      output: 'a threaded conversation',
    },
    accounts: true,
    data: ['messages'],
  },
  {
    id: 'maps',
    label: 'Maps / location',
    category: 'Smarts',
    feature: {
      name: 'Maps & location',
      does: 'Map display and location features (geocoding, nearby search) via a maps provider',
      input: 'a location or address',
      output: 'a map with results',
    },
    integrations: ['maps'],
  },
];

const TILE_INDEX = new Map(TILES.map((t) => [t.id, t]));

/** Look up a tile by id. Returns undefined for unknown ids. */
export function tileById(id) {
  return TILE_INDEX.get(id);
}

/** Distinct tile categories in first-seen order (for UI grouping). */
export function tileCategories() {
  const seen = [];
  for (const t of TILES) if (!seen.includes(t.category)) seen.push(t.category);
  return seen;
}

/**
 * App-category seeds. Selecting one pre-fills a starter answer set so the
 * founder is editing something real instead of staring at empty boxes. Each seed
 * lists tile ids to enable, a couple of stored-data labels, and starter
 * non-goals (the highest-leverage anti-hallucination line).
 *
 * @typedef {Object} Seed
 * @property {string}   label
 * @property {string}   pitch
 * @property {string}   audience
 * @property {string}   mainAction
 * @property {string[]} tiles      tile ids to turn on
 * @property {string[]} data       stored-data labels
 * @property {string[]} nonGoals   starter out-of-scope items
 * @property {string[]} [doneWhen] starter definition-of-done lines
 */
export const SEEDS = {
  saas: {
    label: 'SaaS / web app',
    pitch: 'A subscription web app that helps teams do one job really well.',
    audience: 'Small teams and solo professionals',
    mainAction: 'Create and manage their core records',
    tiles: ['auth', 'crud', 'dashboard', 'payments', 'plans'],
    data: ['workspaces', 'records'],
    nonGoals: ['No native mobile apps in v1', 'No SSO / SAML for enterprise', 'No on-prem deployment'],
    doneWhen: ['A new user can sign up, create a record, and upgrade to a paid plan'],
  },
  marketplace: {
    label: 'Marketplace',
    pitch: 'A two-sided marketplace connecting people who have something with people who want it.',
    audience: 'Buyers and sellers in a specific niche',
    mainAction: 'List an item or book a listing',
    tiles: ['auth', 'profiles', 'search', 'payments', 'notifications'],
    data: ['listings', 'bookings', 'reviews'],
    nonGoals: ['No in-house logistics or delivery', 'No dispute-mediation team', 'No multi-currency payouts in v1'],
    doneWhen: ['A buyer can find a listing and pay; a seller gets notified and paid'],
  },
  tool: {
    label: 'Developer / utility tool',
    pitch: 'A focused utility that takes an input and returns a useful result, fast.',
    audience: 'Developers and power users',
    mainAction: 'Paste an input and get the transformed output',
    tiles: ['crud', 'export'],
    data: ['saved items'],
    nonGoals: ['No user accounts in v1', 'No payments', 'No team collaboration'],
    doneWhen: ['A user can run the core transform and export the result without signing up'],
  },
  social: {
    label: 'Social / community',
    pitch: 'A community app where people post, react, and talk to each other.',
    audience: 'Members of an interest-based community',
    mainAction: 'Post something and see the feed react',
    tiles: ['auth', 'profiles', 'chat', 'notifications', 'realtime'],
    data: ['posts', 'comments', 'follows'],
    nonGoals: ['No video calls', 'No recommendation ML', 'No ad system in v1'],
    doneWhen: ['A user can post, another can react/reply, and both get notified'],
  },
  content: {
    label: 'Content / blog / media',
    pitch: 'A publishing app for creating, organizing, and sharing content.',
    audience: 'Creators and their readers',
    mainAction: 'Write and publish a post',
    tiles: ['auth', 'crud', 'search', 'upload'],
    data: ['posts', 'media'],
    nonGoals: ['No paid memberships in v1', 'No native apps', 'No AI comment moderation'],
    doneWhen: ['An author can publish a post with an image and a reader can find it via search'],
  },
};

const SEED_INDEX = new Map(Object.entries(SEEDS));

/** Look up a category seed by id. Returns undefined for unknown ids. */
export function seedById(id) {
  return SEED_INDEX.get(id);
}

/** Merge helper: append unique (case-insensitive) items into a list, in order. */
function mergeUnique(base, extra) {
  const out = Array.isArray(base) ? base.slice() : [];
  const seen = new Set(out.map((s) => String(s).toLowerCase()));
  for (const item of extra || []) {
    const key = String(item).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Fold a list of tile ids into an answers object: fills up to three empty
 * feature slots with the tiles' implied feature specs, and unions any implied
 * accounts / integrations / stored-data. Non-destructive: existing filled
 * features and other answers are preserved. Unknown ids are ignored.
 *
 * @param {object} answers   any answers-shaped object (need not be normalized)
 * @param {string[]} tileIds tile ids to apply
 * @returns {object} a new answers object (a shallow-ish copy — safe to persist)
 */
export function applyTiles(answers, tileIds) {
  const src = answers && typeof answers === 'object' ? answers : {};
  const base = emptyAnswers();

  // Start from a clone of the incoming answers, backfilled with empty defaults.
  const out = {
    ...base,
    ...src,
    features: (Array.isArray(src.features) ? src.features : base.features).map((f) =>
      f && typeof f === 'object'
        ? { name: f.name || '', does: f.does || '', input: f.input || '', output: f.output || '' }
        : { name: '', does: '', input: '', output: '' },
    ),
    data: Array.isArray(src.data) ? src.data.slice() : (base.data.slice()),
    integrations: Array.isArray(src.integrations) ? src.integrations.slice() : base.integrations.slice(),
    nonGoals: Array.isArray(src.nonGoals) ? src.nonGoals.slice() : base.nonGoals.slice(),
    doneWhen: Array.isArray(src.doneWhen) ? src.doneWhen.slice() : base.doneWhen.slice(),
  };
  while (out.features.length < 3) out.features.push({ name: '', does: '', input: '', output: '' });

  const ids = Array.isArray(tileIds) ? tileIds : [];
  const isBlank = (f) => !f || (!f.name && !f.does && !f.input && !f.output);

  for (const id of ids) {
    const tile = tileById(id);
    if (!tile) continue;

    // Place the tile's feature in the first blank slot, if there is room and it
    // is not already present (by name, case-insensitive).
    const already = out.features.some(
      (f) => f.name && f.name.toLowerCase() === tile.feature.name.toLowerCase(),
    );
    if (!already) {
      const slot = out.features.findIndex(isBlank);
      if (slot !== -1) out.features[slot] = { ...tile.feature };
    }

    if (tile.accounts) out.accounts = true;
    if (tile.integrations) {
      out.integrations = mergeUnique(
        out.integrations,
        tile.integrations.filter((i) => INTEGRATIONS.includes(i)),
      );
    }
    if (tile.data) out.data = mergeUnique(out.data, tile.data);
  }
  return out;
}

/**
 * Produce a starter answers object from a category seed id. Fills the pitch /
 * audience / main action, applies the seed's tiles, and seeds the stored data,
 * non-goals, and definition-of-done. Returns emptyAnswers() for unknown ids.
 */
export function seedAnswers(id) {
  const seed = seedById(id);
  if (!seed) return emptyAnswers();
  const withTiles = applyTiles(emptyAnswers(), seed.tiles);
  return {
    ...withTiles,
    pitch: seed.pitch,
    audience: seed.audience,
    mainAction: seed.mainAction,
    data: mergeUnique(withTiles.data, seed.data),
    nonGoals: mergeUnique(withTiles.nonGoals, seed.nonGoals),
    doneWhen: mergeUnique(withTiles.doneWhen, seed.doneWhen || []),
  };
}
