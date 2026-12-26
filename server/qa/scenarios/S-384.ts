import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-384', feature: 'Stretches board', title: 'A new stretch has no order buttons until it is saved', persona: 'superset-builder', brief: 'feature-map', edge: true,
  steps: [
    'Board > Stretches. Press + New stretch and look at the form.',
    'Close it with Cancel. Tap the name of the first stretch in a group to edit it.',
    'Look at the two buttons under "Order on the board".',
  ],
  expected: [
    'The new-stretch form has no "Order on the board" group.',
    'The edit form of an existing stretch has the group.',
    'On the first stretch of its group "Move <name> up" is disabled and "Move <name> down" is active; on the last one it is the other way round. A stretch alone in its group has both disabled.',
  ],
};

export default scenario;
