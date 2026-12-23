import type { Scenario } from '../scenarios.ts';

// ---- Terms ----
const scenario: Scenario = {
  id: 'S-359', feature: 'Terms', title: 'A signed-in account that never accepted sees only the accept screen', persona: 'new-user', brief: 'terms-acceptance', edge: true,
  steps: [
    'Open the app signed in with an account that signed in before this feature existed (or one whose box was not remembered). (Test accounts count as accepted, so use a real account.)',
    'Look at the screen, and try the Board behind it. Press Continue without ticking, then tick and turn the connection off and press Continue.',
    'Turn the connection back on, press Continue again, then reload.',
  ],
  expected: [
    'Only "Before you continue" shows, with the box, Continue and Sign out; no tabs or Board.',
    'Continue is off until the box is ticked; offline it says "Could not save your answer. Check the connection and try again." and the app stays closed.',
    'Online it opens the app, and a reload goes straight to the app.',
  ],
};

export default scenario;
