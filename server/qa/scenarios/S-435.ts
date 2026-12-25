import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-435', feature: 'Stretches Occasional', title: 'On a computer every occasional group shows with an Occasional pill and no fold', persona: 'superset-builder', brief: 'stretch-warmup-group-occasional',
  steps: [
    'Make the window wide (700 px or more, for example full screen). Board > Stretches and look at a day column under the daily groups.',
    'Narrow the window below 700 px, look again, then widen it back.',
  ],
  expected: [
    'Each occasional group is a normal card with a small Occasional pill beside its group name. There is no Occasional fold row and no "Once in a while" heading.',
    'Below 700 px the pills are gone and the one Occasional fold row appears, closed; at the wide width the pills are back.',
  ],
  edge: true,
};

export default scenario;
