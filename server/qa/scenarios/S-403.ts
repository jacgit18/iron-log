import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-403', feature: 'To-do goals', title: 'Empty list explains itself; all done shows "Nothing open" with the Done list', persona: 'new-user', brief: 'todo-goals', edge: true,
  steps: [
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail) on a fresh account and read the panel.',
    'Add one goal, "Jump rope", and tick it.',
    'Look at the panel, then open the Done list.',
  ],
  expected: [
    'Before any goal exists the panel shows a sentence saying what the list is for and how to add a goal, and no Done list.',
    'After the only goal is ticked the open list reads "Nothing open".',
    'The Done list is visible and shows "Done (1)" with "Jump rope" and its date.',
  ],
};

export default scenario;
