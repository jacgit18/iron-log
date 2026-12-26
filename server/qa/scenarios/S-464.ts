import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-464', feature: 'Stretches reference list', title: 'A group moved to a new name starts open, even when its old name was folded', persona: 'recipe-collector', brief: 'stretch-reference-list', edge: true,
  steps: [
    'On a desktop-width window open Board, Stretches. On Monday tap the Warm-up header to shut it.',
    'Tap the Warm-up header again to open it, then tap the name Arm Circles.',
    'In the form change Group from Warm-up to "Prep" and press Save. Look at Monday\'s Pre-workout.',
  ],
  expected: [
    'Warm-up shows only its header.',
    'Warm-up opens and shows Arm Circles; the form opens titled Edit stretch.',
    'A group named Prep is open and holds Arm Circles. (The old name Warm-up is no longer listed if nothing else is in it.)',
  ],
};

export default scenario;
