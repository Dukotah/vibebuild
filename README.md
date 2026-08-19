# VibeBuild

**Answer 10 questions about your app idea and get a structured spec — user stories, data model, component list, and API routes — ready to paste into Cursor, Bolt, v0, Replit, or any AI coding tool.**

**[Live demo → dukotah.github.io/vibebuild](https://dukotah.github.io/vibebuild/)**

The #1 reason vibe-coding sessions fail is not the AI — it's the prompt. Developers using Cursor, v0, Bolt, and Replit burn hours in hallucination loops because they handed the model a fuzzy idea instead of a structured spec. Cursor, Bolt, and Replit all tell you to start from a PRD, but none give you a tool to write one.

VibeBuild is that tool. Answer 10 plain-English questions and it derives a copy-paste-ready Markdown spec that front-loads exactly the constraints an LLM needs to stop guessing.

## What you get

From your answers, VibeBuild derives and renders:

- **Overview** — a prompt preamble that tells the AI how to use the spec.
- **User Stories** — one per feature plus account/billing lifecycle stories, in the "As a X, I want Y, so that Z" form.
- **Data Model** — an entity table per stored-data answer, with inferred field types, foreign keys to `User` when you have accounts, and a `Subscription` entity when you use Stripe.
- **Component List** — a component tree matched to your deployment target (React web / React Native / Electron), with `List` / `Form` / `Card` per entity and a panel per feature.
- **API Routes** — REST CRUD per entity, auth routes when you have login, and integration endpoints/webhooks (Stripe, email, uploads, AI).
- **Recommended Stack** and a **Suggested Build Order** vertical-slice plan.

Then **Copy** it, or **Download .md**, and paste it as the first message to your AI coding tool.

## How it works

Everything is deterministic template logic — no API, no secrets, nothing leaves your browser.

- `src/model.js` — the 10-question schema, answer normalization, and validation.
- `src/derive.js` — the engine: singular/plural/case helpers, field-type inference, and the four artifact builders (stories, data model, components, API routes) plus a stack recommender.
- `src/spec.js` — renders the derived spec to a single Markdown document.
- `data/examples.js` — one-click filled-in example ideas.
- `index.html` + `src/app.js` — the only DOM layer; imports the pure modules above.

The pure modules touch no browser globals, so they run under Node — which is how the tests exercise them directly.

## Run tests locally

```bash
node --test
```

65 tests cover the word helpers, field-type inference, every artifact builder, validation edge cases, and full end-to-end Markdown rendering for each example.

## License

MIT © 2026 Dukotah
