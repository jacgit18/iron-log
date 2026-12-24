import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-362', feature: 'Stretches warm-up', title: 'Remove a warm-up item and undo it; an empty name goes back to the old one', persona: 'heavy-logger', brief: 'stretches-board-consistency', edge: true,
  steps: [
    'Board > Stretches > Edit on the warm-up. Clear the name of an item and press Enter.',
    'Press Remove on the item, then Remove again to confirm. Press Undo in the notice.',
  ],
  expected: [
    'The name goes back to what it was; an empty name is never saved.',
    'The first press arms the button (the row is marked for removal), the second removes the item and shows an Undo notice. Undo brings the item back with its days and its ticks.',
  ],
};

export default scenario;
