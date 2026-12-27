import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-484', feature: 'Merged Board', title: 'The Add stretch row at the end of a section has no day preset', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab.',
    'Scroll to the end of the Pre-workout section and press Add stretch.',
    'Read the Phase buttons and How often, then press Cancel.',
  ],
  expected: [
    'The Pre-workout section ends with an Add stretch button (with Collapse all or Expand all beside it).',
    'The form opens titled New stretch with Dynamic highlighted and How often at Every day; no Days buttons show.',
    'Cancel closes the form and adds nothing. The week card\'s Add menu is a separate button and was not used.',
  ],
};

export default scenario;
