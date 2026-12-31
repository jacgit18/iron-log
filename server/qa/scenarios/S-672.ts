import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-672', feature: 'Your exercises', title: 'Remove a piece of equipment under Your equipment and bring it back with Undo', persona: 'superset-builder', brief: 'exercises-to-settings',
  steps: [
    'Open Settings, then Your exercises, and scroll to Your equipment.',
    'Press Remove on a piece of equipment that no exercise uses. If every one is in use, try Remove on one anyway and read the answer.',
    'Read the Removed notice and press Undo.',
  ],
  expected: [
    'Step 1: Your equipment lists the equipment with a Remove button each.',
    'Step 2: an unused item leaves the list and a Removed notice appears; an item an exercise uses is refused and stays.',
    'Step 3: Undo puts the equipment back in the list.',
  ],
  edge: true,
};

export default scenario;
