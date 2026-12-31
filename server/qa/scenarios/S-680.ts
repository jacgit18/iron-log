import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-680', feature: 'Program tab clarity', title: 'Program header on a phone: no tab row, Tips · n in the card, Create stays the floating pill', persona: 'new-user', brief: 'program-header-tabs-in-card', edge: true, device: true,
  steps: [
    'On a phone (or a window below 700 px), open Program.',
    'Look at the top card: the program name, its pill and the A | B switch.',
    'Look for a Programs, Saved and Compare tab row and for a + New program button in the card.',
    'Find the Tips · n button and press it, then press Back.',
    'Find the floating + New program pill and press it.',
  ],
  expected: [
    'Step 2: the card shows the identity row and the A | B switch across the full width.',
    'Step 3: there is no tab row and no + New program button in the card.',
    'Step 4: Tips opens as its own page (address ends in #/program/tips); Back returns to Program.',
    'Step 5: the same new-program sheet opens as before.',
  ],
};

export default scenario;
