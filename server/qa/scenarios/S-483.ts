import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-483', feature: 'Merged Board', title: 'On a phone the + Add menu follows the day tab you pick', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'Open Board on a phone-width window and pick the Monday day tab. Press Add and read the items, then press Escape.',
    'Pick the Friday day tab. Press Add and read the items.',
    'Press Post-workout stretch, Friday and read the Days buttons, then press Cancel.',
  ],
  expected: [
    'The items read "Pre-workout stretch, Monday" and "Post-workout stretch, Monday".',
    'The items now read "Pre-workout stretch, Friday" and "Post-workout stretch, Friday".',
    'Only Fri is highlighted under Days. Cancel closes the form and adds nothing to Friday.',
  ],
};

export default scenario;
