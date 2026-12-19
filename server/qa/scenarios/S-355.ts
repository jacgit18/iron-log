import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-355', feature: 'Turn off an exercise', title: 'A card with sets logged this week is hidden when off and its history is kept', persona: 'paid-monthly', brief: 'turn-off-exercise', edge: true,
  steps: [
    'On the Board, log a set on one Day 1 card.',
    'On the Program tab, switch that card off, then open Progress and Export.',
    'Switch the card on again and open the Board.'
  ],
  expected: [
    'The card leaves the Board while it is off, and Day 1\'s count drops by one.',
    'Progress and the export still show the logged set.',
    'After switching on, the card is back with its logged set.'
  ],
};

export default scenario;
