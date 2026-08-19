// examples.js — a few fully-filled idea presets so users can see a real spec
// in one click. Pure data, no DOM.

export const EXAMPLES = [
  {
    id: 'habit',
    label: 'Habit tracker',
    answers: {
      pitch: 'A habit tracker that nudges you the moment you are about to break a streak.',
      audience: 'Busy people trying to build daily habits',
      mainAction: 'Check off a habit for today',
      features: [
        { name: 'Streak counter', does: 'Track consecutive days a habit is completed', input: 'daily check-ins', output: 'a live streak number and best-streak record' },
        { name: 'Smart reminders', does: 'Notify the user before a streak lapses', input: 'habit schedule and time zone', output: 'a push/email nudge' },
        { name: 'Weekly review', does: 'Summarize completion rates', input: 'the week of check-ins', output: 'a chart and a short recap' },
      ],
      accounts: true,
      data: ['habits', 'check-ins', 'reminders'],
      integrations: ['email'],
      deployment: 'web',
    },
  },
  {
    id: 'invoices',
    label: 'Freelancer invoicing',
    answers: {
      pitch: 'A dead-simple invoicing app for freelancers who hate spreadsheets.',
      audience: 'Solo freelancers and consultants',
      mainAction: 'Create and send an invoice',
      features: [
        { name: 'Invoice builder', does: 'Compose line-item invoices', input: 'client, line items, rates', output: 'a branded PDF invoice' },
        { name: 'Payment collection', does: 'Let clients pay online', input: 'an invoice link', output: 'a paid/unpaid status' },
        { name: 'Client book', does: 'Store recurring clients', input: 'client details', output: 'reusable client records' },
      ],
      accounts: true,
      data: ['clients', 'invoices', 'payments'],
      integrations: ['stripe', 'email'],
      deployment: 'web',
    },
  },
  {
    id: 'recipes',
    label: 'Recipe box (no login)',
    answers: {
      pitch: 'A personal recipe box that lives entirely in your browser.',
      audience: 'Home cooks',
      mainAction: 'Save a recipe',
      features: [
        { name: 'Recipe cards', does: 'Store recipes with ingredients and steps', input: 'title, ingredients, steps', output: 'a printable recipe card' },
        { name: 'Search', does: 'Find recipes by ingredient', input: 'a search term', output: 'matching recipes' },
        { name: '', does: '', input: '', output: '' },
      ],
      accounts: false,
      data: ['recipes'],
      integrations: ['none'],
      deployment: 'web',
    },
  },
];
