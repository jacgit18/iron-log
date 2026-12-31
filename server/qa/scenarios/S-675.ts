import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-675', feature: 'Program tab clarity', title: 'Program header on a wide screen: Programs, Saved and Compare tabs sit inside the program card', persona: 'new-user', brief: 'program-header-tabs-in-card',
  steps: [
    'On a desktop-width window (above 700 px), open Program.',
    'Look at the top card: find the tab row with Programs, Saved and Compare, and Tips · n and + New program at its right end.',
    'Look under the tab row for the program name, its pill and the A | B switch.',
    'Press Saved, then Compare, then Programs; after each, look at the card and the address bar.',
    'On Compare, reload the page, then press the browser Back button.',
  ],
  expected: [
    'Step 2: one card holds the tab row; Programs is the selected tab (raised chip with a gold dot, not solid gold); Tips · n and + New program are at the right.',
    'Step 3: the identity row (eyebrow, name, pill, facts) and the A | B switch are in the same card.',
    'Step 4: each tab opens its own screen, the same card stays at the top, and the address changes per tab.',
    'Step 5: after the reload Compare is still open; Back goes up one screen.',
  ],
};

export default scenario;
