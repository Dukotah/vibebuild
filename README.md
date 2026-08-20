# VibeBuild

**Turn a fuzzy app idea into a paste-ready build prompt or a full structured spec — user stories, data model, component list, API routes, non-goals, and a definition of done — ready to paste into Cursor, Bolt, Lovable, Replit, v0, Claude Code, or any AI coding tool.**

**[Live demo → dukotah.github.io/vibebuild](https://dukotah.github.io/vibebuild/)**

The #1 reason vibe-coding sessions fail is not the AI — it's the prompt. Developers using Cursor, v0, Bolt, and Replit burn hours in hallucination loops because they handed the model a fuzzy idea instead of a structured spec. Cursor, Bolt, and Replit all tell you to start from a PRD, but none give you a tool to write one.

VibeBuild is that tool. Answer a few plain-English questions and it **derives** a copy-paste-ready artifact that front-loads exactly the constraints an LLM needs to stop guessing. Unlike prompt-only generators, VibeBuild runs a deterministic derive engine: it infers entities with foreign keys, per-entity CRUD routes, a target-aware component tree, and a build order — so the output is structurally trustworthy, not a template concatenation.

## Two modes, one engine

Toggle at the top of the form:

- **⚡ Quick prompt** — the fast top-of-funnel. A single compact block: engineered operating instructions + overview + must-have features + out-of-scope + definition of done + recommended stack. Paste it and go.
- **🧱 Full spec** — the deep artifact. Everything in quick mode plus the derived **Data Model** (entities, inferred field types, `User` FKs, `Subscription` for Stripe), **Component List**, **API Routes** (REST CRUD per entity), and a **Suggested Build Order**.

Both modes emit the anti-hallucination scaffolding rivals miss:

- **Engineered operating instructions** — work in small verifiable steps, propose the file structure first, state the stack, never commit secrets, ask only when genuinely ambiguous, and summarize how to run it. Tuned per target (Cursor / Bolt / Lovable / Replit / v0 / Claude Code).
- **Out of Scope / non-goals block** — the single highest-leverage line against over-building ("No payroll processing", "No bank connections in v1"). Even when you name none, it emits the "ask before adding anything not in this spec" guardrail.
- **Definition of Done** — tells the AI when to stop.

## Cut the input friction

- **App-category seeds** (SaaS, marketplace, tool, social, content) pre-fill a real starter answer set — pitch, features, stored data, and starter non-goals — so you edit something concrete instead of staring at empty boxes.
- **Feature tiles** drop in ready-made features that carry their *implied behavior* (tap "Payments" and the engine gets "Stripe checkout + webhooks + billing page", plus the accounts/integration/data it implies), so a rich spec falls out of far less typing.
- **Worked examples** load a complete idea in one click.

## Live feedback that keeps you here

- **Completeness meter (0–100)** updates as you type, with the top targeted nudges ("Name a non-goal to stop the AI over-building", "List stored data for a richer model").
- **Live output** — the prompt/spec re-renders on every keystroke, no "Generate" round-trip.
- **Draft persistence** — your work auto-saves to `localStorage`, so an accidental refresh no longer wipes the idea. A **Clear draft** button resets when you want a blank slate.

## How it works

Everything is deterministic template logic — no API, no secrets, nothing leaves your browser.

- `src/model.js` — the question schema, answer normalization, validation, and the 0–100 completeness meter.
- `src/derive.js` — the engine: singular/plural/case helpers, field-type inference, and the four artifact builders (stories, data model, components, API routes) plus a target-aware stack recommender.
- `src/prompt.js` — the prompt-craft layer: engineered operating instructions, per-target tuning, the non-goals and definition-of-done blocks, and the compact quick-prompt renderer.
- `src/spec.js` — renders the deep spec and switches modes (`render(answers, 'quick' | 'deep')`).
- `src/seeds.js` — curated feature tiles and app-category seeds (implied-behavior specs the engine can use).
- `data/examples.js` — one-click filled-in example ideas.
- `index.html` + `src/app.js` — the only DOM layer; imports the pure modules above.

The pure modules touch no browser globals, so they run under Node — which is how the tests exercise them directly.

## Run tests locally

```bash
node --test
```

123 tests cover the word helpers, field-type inference, every artifact builder, validation and completeness edge cases, the two output modes, the prompt-craft blocks, the feature tiles / category seeds, and full end-to-end Markdown rendering for every example and seed in both modes.

## Changelog

### 2.0.0 — Two modes on one engine

- **Quick-prompt mode** added alongside the deep spec, behind a single toggle. Quick mode reuses the same derive engine but renders a compact paste-ready build prompt.
- **Engineered operating-instruction block** replaces the old one-line preamble (small steps, structure-first, stated stack, no secrets, ask-only-when-ambiguous), with a **per-target tuning line** for Cursor / Bolt / Lovable / Replit / v0 / Claude Code.
- **Out-of-Scope / non-goals** and **Definition-of-Done** blocks in both outputs — the highest-leverage anti-hallucination levers.
- **Completeness meter (0–100)** with targeted nudges, and **live rendering** on every change.
- **localStorage draft persistence** (`vibebuild:v1`) so a refresh no longer wipes your idea.
- **Feature tiles + app-category seeds** cut input friction: tiles carry implied behavior, seeds pre-fill a full starter answer set.
- README, OG/Twitter meta, and the test count fixed (now **123** — the v1 README claimed 65).

## License

MIT © 2026 Dukotah
