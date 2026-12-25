import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-362', feature: 'Stretches warm-up', title: 'Remove a warm-up item and undo it; an empty name goes back to the old one', persona: 'heavy-logger', brief: 'stretches-board-consistency', edge: true,
  steps: [
    'Board > Stretches. In the Warm-up card tap an item\u2019s name to open Edit warm-up. Clear the Name and press Save.',
    'Put the name back (or press Cancel). Open the item again, press Remove, then press it again where it reads "Tap again to remove". Press Undo in the notice.',
  ],
  expected: [
    'The sheet says "Enter a name." and stays open; an empty name is never saved.',
    'The first press turns the button into "Tap again to remove"; the second closes the sheet, removes the item and shows an Undo notice at the top of that day. Undo brings the item back with its days and its ticks.',
  ],
};

export default scenario;
