import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-616', feature: 'Tips library', title: 'Adding a tip from the Tips side of Exercises still works, and the Tips count follows it', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup',
  steps: [
    'Open Program, press "Exercises", then press the button that starts "Tips".',
    'Press New tip, type the Title "Rest 2 minutes" and in Tip "Rest two minutes between heavy sets.", then press Save.',
    'Read the switch above the list, then press "Library" and press the Tips button again.',
    'Reload the page.',
  ],
  expected: [
    'Step 2: the sheet closes and "Rest 2 minutes" is a row with a one-line preview of its text.',
    'Step 3: the switch button reads "Tips · 1" (it read "Tips · 0" before); after Library and back the row is still there.',
    'Step 4: the reload reopens Exercises on the Tips side with the row and "Tips · 1".',
  ],
};

export default scenario;
