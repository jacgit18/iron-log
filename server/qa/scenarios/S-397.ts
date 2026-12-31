import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-397', feature: 'To-do goals', title: 'Type a to-do goal, press Enter, and it is still there after a reload', persona: 'new-user', brief: 'todo-goals',
  steps: [
    'Open Progress, then To-do goals (on a phone press the To-do goals tile near the bottom of Progress; on a wide screen pick To-do goals in the rail).',
    'In the To-do goals panel type "Jump rope" in the add box and press Enter.',
    'Type "Strict pull-up" and press Enter.',
    'Reload the page and open Progress, then To-do goals again.',
  ],
  expected: [
    'After the first Enter "Jump rope" is a row in the open list and the add box is empty.',
    'After the second Enter "Strict pull-up" sits above "Jump rope" (newest at the top).',
    'After the reload both goals are still there in the same order.',
    'Weight goals, which is its own section, is unchanged.',
  ],
};

export default scenario;
