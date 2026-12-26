import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-394', feature: 'History step name', title: 'In a lift with both, a back-dated session has a blank step and today\'s session has its step', persona: 'superset-builder', brief: 'history-step-name', edge: true,
  steps: [
    'Program tab. Press + Add exercise. In the Exercise box type "Dip Progression". Tap the bar "Progression steps (optional)", type Bench dip and Parallel bar dip as the two steps, tick Day 1 to Day 7 and press Save.',
    'Board tab. On today\'s day press Log on the Dip Progression card. Set Date to a day three days ago. Untick "Check off the card". Press Save set.',
    'Back on the Board, tick "Mark Dip Progression done" on today\'s day.',
    'Progress tab. Under Exercises press Exercise charts (on a wide screen the cards are already there) and tap the Dip Progression card. Read the Step cell of both rows.',
  ],
  expected: [
    'The Detail sheet has two rows and a Step column.',
    'The newest row (today) shows Bench dip under Step.',
    'The older row (three days ago) has nothing under Step: no dash, no text. On a phone its card has no step on line 2, only the phase.',
  ],
};

export default scenario;
