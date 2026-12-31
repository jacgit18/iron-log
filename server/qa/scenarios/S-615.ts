import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-615', feature: 'Tips library', title: 'On a phone the Tips · n button is easy to hit, and the old #/program/tips link opens the Tips page', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup', edge: true, device: true,
  steps: [
    'On a phone (or a window under 700 px wide) open Program and read the buttons that switch the view.',
    'Press Tips · n in the program header.',
    'Go back, then type #/program/tips at the end of the app\'s web address and press Enter.',
  ],
  expected: [
    'Step 1: the only view is Programs, with no clipping or sideways scroll, and the Tips · n button is easy to hit with a thumb.',
    'Step 2: the Tips panel with its New tip button is shown and the address ends in #/program/tips.',
    'Step 3: the Tips page opens again; Back goes up one screen.',
  ],
};

export default scenario;
