import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-401', feature: 'To-do goals', title: 'Two goals for the same exercise add it to Ideas to try only once', persona: 'paid-monthly', brief: 'todo-goals', edge: true,
  steps: [
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add two to-do goals, "Pistol squat" and "Pistol squat for reps".',
    'Edit both and pick the same library exercise in each; save.',
    'On the first goal press Add to Ideas to try.',
    'Look at the second goal.',
    'Open Ideas to try and count the rows for that exercise.',
  ],
  expected: [
    'Right after the first press the first goal shows the "In Ideas to try" chip.',
    'The second goal shows the chip too, with no Add to Ideas to try button, because the exercise is already in the list.',
    'Ideas to try holds that exercise exactly once.',
  ],
};

export default scenario;
