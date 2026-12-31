import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-402', feature: 'To-do goals', title: 'A backup and restore returns the same to-do goals, open and done', persona: 'new-user', brief: 'todo-goals',
  steps: [
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add "Jump rope" and "Strict pull-up", give "Strict pull-up" a note and a target date, and tick "Jump rope".',
    'Open Settings and open Backups & data, unfold "Save or load a file yourself" and press Export all data.',
    'Back in To-do goals delete both goals.',
    'In Settings press Import from file, choose the exported file, tick every section and press Replace my data (tap again to confirm).',
    'Open Progress, then To-do goals again.',
  ],
  expected: [
    'The restored list has "Strict pull-up" open with its note and target date.',
    '"Jump rope" is in Done (1) with the date it was ticked.',
    'No goal is duplicated or missing.',
  ],
};

export default scenario;
