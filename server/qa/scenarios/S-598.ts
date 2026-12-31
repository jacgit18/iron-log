import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-598', feature: 'Weight goals rows', title: 'An exercise whose goals are all reached sits in the closed Reached fold', persona: 'heavy-logger', brief: 'progress-goals-and-tips-cleanup', edge: true,
  steps: [
    'Sign in as Heavy logger and open the Weight goals panel on Progress.',
    'Set a goal on an exercise with a logged set at a weight at or below your best (for example 5 lb on Hack Squat) and Save goal; set a second goal on another exercise at a weight far above your best.',
    'Reload and open Weight goals again.',
    'Press Reached (1).',
  ],
  expected: [
    'Step 3: the far-above exercise is in the open list; the exercise whose goal is met is not, and a closed Reached (1) line sits under the list.',
    'Step 4: the Reached fold opens and shows that exercise\'s row; it opens like any row.',
  ],
};

export default scenario;
