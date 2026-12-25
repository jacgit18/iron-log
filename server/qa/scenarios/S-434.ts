import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-434', feature: 'Stretches Occasional', title: 'On a phone the Occasional stretches sit behind one closed fold row with its count', persona: 'superset-builder', brief: 'stretch-warmup-group-occasional',
  steps: [
    'Make the window phone width (under 700 px wide). Board > Stretches and pick a day. Look under the daily groups.',
    'Press the Occasional row.',
    'Tick one stretch inside it, then look at the row.',
    'Press the Occasional row again.',
  ],
  expected: [
    'One row reads Occasional with a count such as 0/3 and an arrow. It is closed: no occasional group is shown, and no heading says "Once in a while".',
    'The row opens and the occasional groups show as cards with no Occasional pill beside the group names.',
    'The row\'s count goes up by one (1/3).',
    'The row closes and the groups hide; the count stays 1/3.',
  ],
};

export default scenario;
