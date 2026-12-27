import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-484', feature: 'Merged Board', title: 'The + on a section bar has no day preset', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab.',
    'Press the + at the right of the Pre-workout bar (named "Add stretch, Pre-workout, Tuesday").',
    'Read the Phase buttons and How often, then press Cancel.',
  ],
  expected: [
    'The Pre-workout bar has a + at its right, and the end of the open section has no Add stretch button.',
    'The form opens titled New stretch with Dynamic highlighted and How often at Every day; no Days buttons show.',
    'Cancel closes the form and adds nothing. The week card\'s Add menu is a separate button and was not used.',
  ],
};

export default scenario;
