import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  singularize, pluralize, pascalCase, kebabCase, entityName, lowerFirst,
  inferFieldType, buildUserStories, buildDataModel, buildComponents,
  buildApiRoutes, deriveSpec, recommendStack,
} from '../src/derive.js';

const FULL = {
  pitch: 'A habit tracker.',
  audience: 'Busy people',
  mainAction: 'Check off a habit for today',
  features: [
    { name: 'Streak counter', does: 'track streaks', input: 'check-ins', output: 'a streak number' },
    { name: 'Reminders', does: 'remind users', input: 'schedule', output: 'a nudge' },
    { name: '', does: '', input: '', output: '' },
  ],
  accounts: true,
  data: ['habits', 'check-ins'],
  integrations: ['email', 'stripe'],
  deployment: 'web',
};

test('singularize handles common plurals', () => {
  assert.equal(singularize('habits'), 'habit');
  assert.equal(singularize('categories'), 'category');
  assert.equal(singularize('boxes'), 'box');
  assert.equal(singularize('check-ins'), 'check-in');
  assert.equal(singularize('class'), 'class');
  assert.equal(singularize('status'), 'status');
});

test('pluralize handles y and sibilants', () => {
  assert.equal(pluralize('habit'), 'habits');
  assert.equal(pluralize('category'), 'categories');
  assert.equal(pluralize('box'), 'boxes');
  assert.equal(pluralize('class'), 'classes');
  assert.equal(pluralize('day'), 'days');
});

test('pascalCase and kebabCase', () => {
  assert.equal(pascalCase('check in log'), 'CheckInLog');
  assert.equal(pascalCase('check-ins'), 'CheckIns');
  assert.equal(kebabCase('CheckInLog'), 'check-in-log');
  assert.equal(kebabCase('User Profile'), 'user-profile');
});

test('entityName singularizes then PascalCases', () => {
  assert.equal(entityName('check-ins'), 'CheckIn');
  assert.equal(entityName('invoices'), 'Invoice');
  assert.equal(entityName(''), 'Record');
});

test('lowerFirst', () => {
  assert.equal(lowerFirst('CheckIn'), 'checkIn');
  assert.equal(lowerFirst(''), '');
});

test('inferFieldType maps common hints', () => {
  assert.equal(inferFieldType('email'), 'string (email)');
  assert.equal(inferFieldType('passwordHash'), 'string (hashed)');
  assert.equal(inferFieldType('createdAt'), 'datetime');
  assert.equal(inferFieldType('isDone'), 'boolean');
  assert.equal(inferFieldType('streak'), 'integer');
  assert.equal(inferFieldType('avatarUrl'), 'string (url)');
  assert.equal(inferFieldType('status'), 'enum (string)');
  assert.equal(inferFieldType('randomThing'), 'string');
});

test('buildUserStories: main action + features become stories', () => {
  const stories = buildUserStories(FULL);
  assert.ok(stories.length >= 3);
  assert.ok(stories.some((s) => /check off a habit/i.test(s.want)));
  assert.ok(stories.some((s) => /track streaks/i.test(s.want)));
});

test('buildUserStories: accounts adds signup + session stories', () => {
  const stories = buildUserStories(FULL);
  assert.ok(stories.some((s) => /sign up and log in/i.test(s.want)));
  assert.ok(stories.some((s) => /sign out/i.test(s.want)));
});

test('buildUserStories: uses generic user when no audience', () => {
  const stories = buildUserStories({ mainAction: 'do a thing', features: [{ name: 'F', does: 'does' }] });
  assert.equal(stories[0].as, 'user');
});

test('buildUserStories: stripe + email integration stories', () => {
  const stories = buildUserStories(FULL);
  assert.ok(stories.some((s) => /pay \/ subscribe/i.test(s.want)));
  assert.ok(stories.some((s) => /email notifications/i.test(s.want)));
});

test('buildDataModel: one entity per stored-data label + User', () => {
  const m = buildDataModel(FULL);
  const names = m.map((e) => e.name);
  assert.ok(names.includes('User'));
  assert.ok(names.includes('Habit'));
  assert.ok(names.includes('CheckIn'));
});

test('buildDataModel: owned records get a userId FK when accounts on', () => {
  const m = buildDataModel(FULL);
  const habit = m.find((e) => e.name === 'Habit');
  assert.ok(habit.fields.some((f) => f.name === 'userId'));
});

test('buildDataModel: no userId FK when accounts off', () => {
  const m = buildDataModel({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], data: ['recipes'], accounts: false });
  const recipe = m.find((e) => e.name === 'Recipe');
  assert.ok(!recipe.fields.some((f) => f.name === 'userId'));
});

test('buildDataModel: stripe adds a Subscription entity', () => {
  const m = buildDataModel(FULL);
  assert.ok(m.some((e) => e.name === 'Subscription'));
});

test('buildDataModel: fallback entity when no data provided', () => {
  const m = buildDataModel({ pitch: 'note app', mainAction: 'save a note', features: [{ name: 'F', does: 'd' }], data: [], accounts: false });
  assert.equal(m.length, 1);
  assert.ok(m[0].fields.some((f) => f.name === 'id'));
});

test('buildDataModel: every entity has an id field', () => {
  for (const e of buildDataModel(FULL)) {
    assert.ok(e.fields.some((f) => f.name === 'id'), `${e.name} needs id`);
  }
});

test('buildComponents: framework tracks deployment target', () => {
  assert.match(buildComponents({ ...FULL, deployment: 'web' }).framework, /React \(web/);
  assert.match(buildComponents({ ...FULL, deployment: 'mobile' }).framework, /React Native/);
  assert.match(buildComponents({ ...FULL, deployment: 'desktop' }).framework, /Electron/);
});

test('buildComponents: accounts add Login/Signup pages', () => {
  const c = buildComponents(FULL).components.map((x) => x.name);
  assert.ok(c.includes('LoginPage'));
  assert.ok(c.includes('SignupPage'));
  assert.ok(c.includes('App'));
  assert.ok(c.includes('NavBar'));
});

test('buildComponents: List/Form/Card per data entity', () => {
  const c = buildComponents(FULL).components.map((x) => x.name);
  assert.ok(c.includes('HabitList'));
  assert.ok(c.includes('HabitForm'));
  assert.ok(c.includes('HabitCard'));
});

test('buildComponents: feature panels + stripe checkout button', () => {
  const c = buildComponents(FULL).components.map((x) => x.name);
  assert.ok(c.includes('StreakCounterPanel'));
  assert.ok(c.includes('CheckoutButton'));
});

test('buildApiRoutes: CRUD per entity', () => {
  const { routes } = buildApiRoutes(FULL);
  const habitRoutes = routes.filter((r) => r.path.startsWith('/api/habits'));
  const methods = habitRoutes.map((r) => r.method);
  assert.ok(['GET', 'POST', 'PATCH', 'DELETE'].every((m) => methods.includes(m)));
});

test('buildApiRoutes: auth routes when accounts on', () => {
  const { routes } = buildApiRoutes(FULL);
  assert.ok(routes.some((r) => r.path === '/api/auth/login'));
  assert.ok(routes.some((r) => r.path === '/api/auth/me' && r.auth === true));
});

test('buildApiRoutes: data routes are guarded when accounts on', () => {
  const { routes } = buildApiRoutes(FULL);
  const list = routes.find((r) => r.path === '/api/habits' && r.method === 'GET');
  assert.equal(list.auth, true);
});

test('buildApiRoutes: data routes are public when accounts off', () => {
  const { routes } = buildApiRoutes({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], data: ['recipes'], accounts: false });
  const list = routes.find((r) => r.path === '/api/recipes' && r.method === 'GET');
  assert.equal(list.auth, false);
});

test('buildApiRoutes: stripe adds checkout + webhook', () => {
  const { routes } = buildApiRoutes(FULL);
  assert.ok(routes.some((r) => r.path === '/api/checkout'));
  assert.ok(routes.some((r) => r.path === '/api/webhooks/stripe' && r.auth === false));
});

test('buildApiRoutes: route paths pluralize correctly', () => {
  const { routes } = buildApiRoutes({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], data: ['categories'], accounts: false });
  assert.ok(routes.some((r) => r.path === '/api/categories'));
});

test('recommendStack: no backend when purely client-side', () => {
  const stack = recommendStack({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], data: [], accounts: false, integrations: [] });
  assert.ok(stack.some((s) => /localStorage/.test(s)));
  assert.ok(!stack.some((s) => /PostgreSQL/.test(s)));
});

test('recommendStack: backend + db when data present', () => {
  const stack = recommendStack(FULL);
  assert.ok(stack.some((s) => /PostgreSQL/.test(s)));
  assert.ok(stack.some((s) => /Stripe/.test(s)));
});

test('recommendStack: data but no accounts/integrations stays on localStorage', () => {
  const stack = recommendStack({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], data: ['recipes'], accounts: false, integrations: [] });
  assert.ok(stack.some((s) => /localStorage/.test(s)), 'single-user data app should not force a server');
  assert.ok(!stack.some((s) => /PostgreSQL/.test(s)));
});

test('recommendStack: Lovable target recommends Supabase for accounts', () => {
  const stack = recommendStack({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], accounts: true, data: ['notes'], target: 'lovable' });
  assert.ok(stack.some((s) => /Supabase/.test(s)));
  assert.ok(stack.some((s) => /Supabase Auth/.test(s)));
});

test('recommendStack: Replit target recommends its built-in backend', () => {
  const stack = recommendStack({ pitch: 'x', mainAction: 'y', features: [{ name: 'F', does: 'd' }], accounts: true, target: 'replit' });
  assert.ok(stack.some((s) => /Replit built-in/.test(s)));
});

test('deriveSpec bundles all artifacts', () => {
  const spec = deriveSpec(FULL);
  assert.ok(spec.stories.length > 0);
  assert.ok(spec.dataModel.length > 0);
  assert.ok(spec.components.components.length > 0);
  assert.ok(spec.api.routes.length > 0);
  assert.ok(spec.stack.length > 0);
});

test('deriveSpec is deterministic', () => {
  assert.deepEqual(deriveSpec(FULL), deriveSpec(FULL));
});

// ── adversarial: identifier safety ────────────────────────────────────────────

test('pascalCase never returns a digit-leading identifier', () => {
  assert.equal(pascalCase('123'), 'N123');
  assert.equal(pascalCase('3d models'), 'N3dModels');
  assert.equal(pascalCase('!!!'), '');
  assert.equal(pascalCase('日本語'), '');
  assert.equal(pascalCase('check-ins'), 'CheckIns');
});

test('entityName is always a valid identifier or Record', () => {
  // numeric-only labels must not become "123" (illegal class name)
  assert.match(entityName('123'), /^[A-Za-z]/);
  assert.equal(entityName('!!!'), 'Record');
  assert.equal(entityName('   '), 'Record');
  assert.equal(entityName('日本語'), 'Record');
});

test('buildDataModel: numeric/garbage labels yield legal entity names', () => {
  const m = buildDataModel({ pitch: 'p', mainAction: 'm', features: [{ name: 'F', does: 'd' }], data: ['123', '!!!'], accounts: false });
  for (const e of m) assert.match(e.name, /^[A-Za-z]/, `${e.name} must start with a letter`);
});

test('buildComponents: punctuation-only feature name still yields a named panel', () => {
  const c = buildComponents({ pitch: 'p', mainAction: 'm', features: [{ name: '!!!', does: 'd' }], data: [], accounts: false });
  const panels = c.components.filter((x) => x.kind === 'feature').map((x) => x.name);
  assert.ok(panels.length === 1);
  assert.notEqual(panels[0], 'Panel', 'panel must carry a real prefix, not bare "Panel"');
  assert.match(panels[0], /^[A-Za-z].*Panel$/);
});

test('buildComponents: all component names are valid identifiers', () => {
  const c = buildComponents({ pitch: 'p', mainAction: 'm', features: [{ name: '3d viewer', does: 'd' }], data: ['123', 'models'], accounts: true, integrations: ['stripe'] });
  for (const comp of c.components) {
    assert.match(comp.name, /^[A-Za-z][A-Za-z0-9]*$/, `${comp.name} is not a legal identifier`);
  }
});

test('deriveSpec never throws on hostile input (huge, unicode, nulls)', () => {
  const big = 'word '.repeat(3000);
  assert.doesNotThrow(() => deriveSpec({ pitch: big, mainAction: big, features: [{ name: big, does: big }], data: [big, '日本語', '123', '!!!'], accounts: true, integrations: ['stripe', 'email', 'ai', 'maps', 'file-upload'] }));
  assert.doesNotThrow(() => deriveSpec(null));
  assert.doesNotThrow(() => deriveSpec(42));
  assert.doesNotThrow(() => deriveSpec({ features: 'nope', data: 5 }));
});
