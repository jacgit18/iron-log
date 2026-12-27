import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-477', feature: 'Merged Board', title: 'On a phone the Mode menu sits in the Board\'s filter row', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board in a window 375 px wide. Read the filter row at the top of the card: Sort, the mode menu and Injury prevention.',
    'Open the Program mode menu, pick "Mode 2 · monthly" and read the row again.',
    'Press Sort, close the sheet, then widen the window to 1280 px and find the Program mode menu.',
  ],
  expected: [
    'The row has the Sort button, the Program mode menu and Injury prevention; no Workout and Stretches buttons sit above the card.',
    'The menu shows "Mode 2 · monthly" and the row does not wrap or overflow sideways.',
    'The Sort sheet opens and closes as before. On the wide window the Program mode menu is inside the week card with Body weight.',
  ],
};

export default scenario;
