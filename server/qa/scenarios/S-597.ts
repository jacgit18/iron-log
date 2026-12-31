import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-597', feature: 'Weight goals rows', title: 'A Weight goals row is one thin line that opens to its phase goals', persona: 'heavy-logger', brief: 'progress-goals-and-tips-cleanup',
  steps: [
    'Sign in as Heavy logger and open Progress, then the Weight goals panel (Manage goals under 1280 px wide).',
    'Press New exercise goal, type "Hack Squat", pick it, enter a Goal of 400 and press Save goal. Then press the Hack Squat row\'s Add a phase goal, choose Hypertrophy, enter 300 and Save goal.',
    'Reload the page, open Weight goals again and look at the Hack Squat row.',
    'Tap the Hack Squat row, then tap it again.',
  ],
  expected: [
    'Step 3: the exercise is one thin row with its name, the goal nearest done with its percent, "2 goals", a bar and your best lift in lb; Change, Remove and Add a phase goal are not shown.',
    'Step 4, first tap: both goals show with Change and Remove on each, and Add a phase goal for a phase not yet used. Second tap: the row closes.',
  ],
};

export default scenario;
