import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-460', feature: 'Stretches reference list', title: 'The Warm-up is an ordinary group with no Add button of its own; + New stretch adds to it through the Group field', persona: 'recipe-collector', brief: 'stretch-reference-list',
  steps: [
    'On a desktop-width window open Board, Stretches and look at Monday\'s Pre-workout section. Look at the first card and its header for an Add button.',
    'Press + New stretch in the top card. Look at the form for Group and Phase.',
    'Type the name "Band pull-apart", set Group to Warm-up and press Save. Look at Monday\'s Pre-workout.',
  ],
  expected: [
    'The Warm-up group is the first card under Pre-workout, drawn like the other groups: a header with a chevron, the name and a stretch count, then its rows (Arm Circles). There is no Add button in the header and no tick box.',
    'The form has a Group field and a Phase field (Dynamic and Static).',
    'Band pull-apart is listed in the Warm-up group, and the count at the right of its header went up by one.',
  ],
};

export default scenario;
