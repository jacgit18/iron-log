import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-361', feature: 'Stretches warm-up', title: 'Add a warm-up item, rename it, and pick the days it shows on', persona: 'heavy-logger', brief: 'stretches-board-consistency',
  steps: [
    'Board > Stretches > Edit on the warm-up. Type "Jump rope" with the description "2 min" and press Add.',
    'Tick the item on today. Change its name to "Jump rope fast" and press Enter.',
    'In the day chips (all pressed) untick Sun, Tue, Thu and Sat, leaving Mon, Wed and Fri. Then untick Mon and Wed too, and try to untick Fri.',
    'Put Mon and Wed back on, then open Tue, Thu and Mon. Reload the page and look again.',
  ],
  expected: [
    'The item shows on every day to begin with (the note says it shows on every day).',
    'The new name appears at once on every day it shows, and today\u2019s tick is still ticked: a rename keeps ticks.',
    'After the first unticks the note says it shows on Mon, Wed, Fri. Unticking Mon and Wed leaves Fri, and Fri cannot be unticked: at least one day stays.',
    'Tue and Thu say "Nothing on <Day>" for the warm-up; Mon shows the item. After the reload everything is as it was left.',
  ],
};

export default scenario;
