import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-402', feature: 'To-do goals', title: 'A backup and restore returns the same to-do goals, open and done', persona: 'new-user', brief: 'todo-goals',
  steps: [
    'Open Progress, then Goals. Add "Jump rope" and "Strict pull-up", give "Strict pull-up" a note and a target date, and tick "Jump rope".',
    'Open Settings and make a backup (export your data) in the way the Settings screen offers.',
    'Back in Goals delete both goals.',
    'In Settings restore the backup you just made.',
    'Open Progress, then Goals again.',
  ],
  expected: [
    'The restored list has "Strict pull-up" open with its note and target date.',
    '"Jump rope" is in Done (1) with the date it was ticked.',
    'No goal is duplicated or missing.',
  ],
};

export default scenario;
