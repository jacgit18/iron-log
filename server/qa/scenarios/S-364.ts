import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-364', feature: 'Stretches warm-up', title: 'Add a warm-up item, rename it, and pick the days it shows on', persona: 'heavy-logger', brief: 'stretches-board-consistency',
  steps: [
    'Board > Stretches. Press Add in the Warm-up card header. Type "Jump rope", Description "2 min", leave How often on Every day and press Save.',
    'Tick the item on today. Tap its name, change Name to "Jump rope fast" and press Save.',
    'Tap the name again, set How often to Pick days, press Mon, Wed and Fri, and press Save. Then open it again, clear Mon, Wed and Fri, and press Save (the sheet stays open with an error).',
    'In the same sheet press Mon, Wed and Fri again and press Save. Then open Tue, Thu and Mon. Reload the page and look again.',
  ],
  expected: [
    'The item shows on every day to begin with, with "2 min" under its name.',
    'The new name appears at once on every day it shows, and today’s tick is still ticked: a rename keeps ticks.',
    'After Pick days the item shows only on Mon, Wed and Fri. With every day cleared, Save says "Pick at least one day." and the sheet stays open.',
    'Tue and Thu say "Nothing on <Day>. Tap a warm-up name to change its days." for the warm-up; Mon shows the item. After the reload everything is as it was left.',
  ],
};

export default scenario;
