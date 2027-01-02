import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-800', feature: 'Program tab clarity', title: 'On a phone + New program sits in the header card beside Tips, with no floating button', persona: 'new-user', brief: 'floating-buttons',
  steps: [
    'On a phone at least 390 px wide (or a 390 px window), open the Program tab.',
    'Look at the top card, on the "You are editing" line, and then at the bottom of the screen above the tab bar.',
    'Press "+ New program" in the card.',
    'Press "Cancel".',
  ],
  expected: [
    'Step 2: "Tips · n" and a gold "+ New program" button sit side by side at the right of "You are editing", and no "+ New program" button floats above the tab bar.',
    'Step 3: the sheet "Create a program" opens.',
    'Step 4: the sheet closes and the Program tab is as before.',
  ],
};

export default scenario;
