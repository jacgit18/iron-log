import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-482', feature: 'Merged Board', title: 'The + Add menu closes on Escape and on a tap outside, and opens nothing', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'Open Board on a phone-width window. Press Add in the week card.',
    'Press Escape on the keyboard.',
    'Press Add again, then tap the Board heading or an empty part of the page outside the list.',
    'Press Add once more and press it a second time.',
  ],
  expected: [
    'The list of two items opens under Add, and Add reports it is expanded.',
    'The list closes, no form opens, and the focus is back on Add.',
    'The list closes and no form opens.',
    'The second press closes the list; still no form.',
  ],
};

export default scenario;
