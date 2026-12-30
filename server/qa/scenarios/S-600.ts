import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-600', feature: 'Goes with combine', title: 'The Goes with chip opens Combine foods; Log leaves one entry with both foods', persona: 'meal-planner', brief: 'goes-with-combine',
  steps: [
    'With Chili and Rice paired, open Recipes, press Log on the Chili row and press Log in the sheet. Read the "Goes with it:" row.',
    'Press "+ Rice" and read the sheet that opens (do not close it yet).',
    'Press "Log" in the sheet.',
    'Close the sheet with Done, open Daily, Nutrition and read today\'s eaten rows.',
  ],
  expected: [
    'Step 1: the row offers "+ Rice" (no "also log it" wording). Nothing about Rice is logged yet.',
    'Step 2: a "Combine foods" sheet opens with a note ending "Replaces Chili", the name "Chili with Rice", two rows (Chili at the amount you just logged, Rice at its usual amount) and a total equal to their sum.',
    'Step 3: the sheet says "Logged Chili with Rice, 2 foods." and offers Undo and Done.',
    'Step 4: today has one eaten row "Chili with Rice" with "· 2 foods" and no separate Chili row; the day has one entry fewer than a separate log of both foods would have.',
  ],
};

export default scenario;
