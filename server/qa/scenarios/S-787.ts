import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-787', feature: 'Grocery still have these', title: 'With nothing ticked long enough ago, no line is drawn', persona: 'recipe-collector', brief: 'grocery-still-have', edge: true,
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back.',
    'Open Groceries, then Shopping, and look above the store lists.',
    'Open Inventory, tick one item, then open Shopping again.',
  ],
  expected: [
    'There is no "Still have these?" line at either visit, and no empty box or heading in its place.',
  ],
};

export default scenario;
