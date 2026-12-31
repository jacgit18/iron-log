import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-404', feature: 'To-do goals', title: 'An open goal past its target date shows an overdue chip; ticking it clears the chip', persona: 'new-user', brief: 'todo-goals', edge: true,
  steps: [
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add "Jump rope" and "Strict pull-up".',
    'Edit "Jump rope" and set the target date to a day last week; save.',
    'Edit "Strict pull-up" and set the target date to next month; save.',
    'Tick "Jump rope".',
  ],
  expected: [
    'Only "Jump rope" shows a warning chip for being overdue; "Strict pull-up" shows its date with no warning.',
    'Nothing else about the overdue goal changes (same place in the list, same buttons).',
    'Once ticked, "Jump rope" is in Done with no overdue chip.',
  ],
};

export default scenario;
