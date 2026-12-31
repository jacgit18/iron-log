import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-405', feature: 'To-do goals', title: 'Deleting a goal\'s exercise from the library keeps the goal and drops the link', persona: 'paid-monthly', brief: 'todo-goals', edge: true,
  steps: [
    'In the Program tab open the exercise library and add a custom exercise named "QA swings".',
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add the goal "Swing practice" and edit it to pick "QA swings" as its exercise; save.',
    'Return to the exercise library and delete "QA swings".',
    'Open Progress, then To-do goals again.',
  ],
  expected: [
    'Before the delete the goal shows its exercise and an Add to Ideas to try button.',
    'After the delete "Swing practice" is still in the list with its title, note and date.',
    'It no longer shows an exercise, a button or a chip, and Edit shows the exercise field empty.',
  ],
};

export default scenario;
