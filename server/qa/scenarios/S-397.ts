import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-397', feature: 'To-do goals', title: 'Type a to-do goal, press Enter, and it is still there after a reload', persona: 'new-user', brief: 'todo-goals',
  steps: [
    'Open Progress, then Goals (below 1000 px, phone or narrow window, press the To-do goals · n button in the Goal type switch; from 1000 px both panels sit side by side).',
    'In the To-do goals panel type "Jump rope" in the add box and press Enter.',
    'Type "Strict pull-up" and press Enter.',
    'Reload the page and open Progress, then Goals again.',
  ],
  expected: [
    'After the first Enter "Jump rope" is a row in the open list and the add box is empty.',
    'After the second Enter "Strict pull-up" sits above "Jump rope" (newest at the top).',
    'After the reload both goals are still there in the same order.',
    'The Weight goals panel beside it is unchanged.',
  ],
};

export default scenario;
