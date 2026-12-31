import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-391', feature: 'Board exercise step line', title: 'Every card with the exercise follows the step, and it is still there after a reload', persona: 'superset-builder', brief: 'board-exercise-step-line', edge: true,
  steps: [
    'Settings > Your exercises. Press Edit Grip Trainer, tap "Progression steps (optional)", type "Towel hold" and "Trainer, light" as steps 1 and 2, press Add step, type "Trainer, heavy" as step 3 and press Save.',
    'On the Board, find the two cards named Grip Trainer (one on Day 1 and one on Day 2; on a phone, use the day tabs). Read the line under each name.',
    'On the Day 1 card, open the ⋯ button (More actions: Grip Trainer) and press "Next step, Grip Trainer". Look at the line on the Day 2 card.',
    'Reload the page. Look at the line on both Grip Trainer cards again.',
  ],
  expected: [
    'Both cards read "Step 1 of 3 · Towel hold" before any press.',
    'After the press the Day 1 card reads "Step 2 of 3 · Trainer, light" and so does the Day 2 card, without opening it.',
    'After the reload both cards still read "Step 2 of 3 · Trainer, light".',
  ],
};

export default scenario;
