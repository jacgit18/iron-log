import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-389', feature: 'Board exercise step line', title: 'A Board card shows the step line once its exercise has steps, and a card without steps stays as it was', persona: 'superset-builder', brief: 'board-exercise-step-line',
  steps: [
    'Look at the Day 1 cards on the Board (on a phone, open its Day 1 tab). Find the card Grip Trainer and note the first card of the day, which has no steps.',
    'Settings > Your exercises. Press Edit Grip Trainer. Tap the bar "Progression steps (optional)".',
    'Type "Towel hold" as step 1 and "Trainer, light" as step 2. Press Add step and type "Trainer, heavy" as step 3. Press Save.',
    'Go back to the Board, Day 1, and look under the name Grip Trainer. Then look at the first card of the day.',
  ],
  expected: [
    'Before the steps, no card has a "Step n of N" line.',
    'After Save, the Grip Trainer card has one muted line under its name that reads "Step 1 of 3 · Towel hold" (the step name in bold).',
    'The first card of the day has no such line and no empty gap in its place; it looks as before.',
  ],
};

export default scenario;
