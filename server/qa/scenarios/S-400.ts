import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-400', feature: 'To-do goals', title: 'A goal with an exercise sends it to Ideas to try, and the chip follows the Ideas list', persona: 'paid-monthly', brief: 'todo-goals',
  steps: [
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add the to-do goal "Learn the box pistol".',
    'Press Edit, pick an exercise from the library in the exercise field (one not already in Ideas to try) and save.',
    'On the goal press Add to Ideas to try.',
    'Open the Board tab, Workout, and look in the Ideas to try panel for that exercise.',
    'Go back to To-do goals and look at the goal.',
  ],
  expected: [
    'The goal shows an Add to Ideas to try button once it has an exercise.',
    'After pressing it the exercise is in Ideas to try.',
    'The goal now shows an "In Ideas to try" chip in place of the button.',
    'Removing the exercise from Ideas to try (idea card: More actions, Delete, Tap again to delete) makes the chip go and the button return (the chip is read from the list, not saved on the goal).',
  ],
};

export default scenario;
