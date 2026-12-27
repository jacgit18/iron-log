import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-364', feature: 'Stretches warm-up', title: 'Add a warm-up item, rename it, and pick the days it shows on', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list',
  steps: [
    'Board > Stretches. Press Add in the Warm-up card header. Type "Jump rope", Note "2 min", leave How often on Every day and press Save.',
    'Tick the item on today. Tap its name, change Name to "Jump rope fast" and press Save.',
    'Tap the name again, set How often to Pick days and press Save with no day pressed (the sheet stays open with an error). Then press Mon, Wed and Fri and press Save.',
    'Look at Tue and Thu, then Mon. Reload the page and look again.',
  ],
  expected: [
    'The item shows on every day to begin with, with "2 min" under its name.',
    'The new name appears at once on every day it shows, and today’s tick is still ticked: a rename keeps ticks.',
    'With no day pressed, Save says "Pick at least one day." and the sheet stays open. After Mon, Wed and Fri it saves and the item shows only on those days.',
    'Tue and Thu have no item from this one in their Warm-up card; Mon shows it. After the reload everything is as it was left.',
  ],
};

export default scenario;
