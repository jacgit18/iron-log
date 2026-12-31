import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-653', feature: 'Tips library', title: 'Open the Tips page from the Tips · n button on Program; Back and a reload keep you there', persona: 'new-user', brief: 'exercises-to-settings',
  steps: [
    'Open Program and find the Tips · n button in the program header (n is how many tips you have).',
    'Press it and look at the address bar.',
    'Add a tip with New tip, then pin it, edit it, and remove it; press Undo on the notice.',
    'Reload the page.',
    'Press the browser Back button.',
  ],
  expected: [
    'Step 1: the button reads "Tips · 0" on an account with no tips.',
    'Step 2: the Tips page opens on its own and the address ends in #/program/tips.',
    'Step 3: list, pin, edit and Undo behave as before.',
    'Step 4: after the reload the Tips page is still open.',
    'Step 5: Back goes up one screen, to the Program tab.',
  ],
};

export default scenario;
