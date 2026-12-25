import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-362', feature: 'Stretches warm-up', title: 'Delete a warm-up item and undo it; an empty name is refused', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list', edge: true,
  steps: [
    'Board > Stretches. In the Warm-up card tap an item’s name to open Edit stretch. Clear the Name and press Save.',
    'Put the name back (or press Cancel). Tick the item on one day, open it again, press Delete, then press it again where it reads "Tap again to delete". Press Undo in the notice at the top of the board.',
  ],
  expected: [
    'The sheet says "Give the stretch a name." and stays open; an empty name is never saved.',
    'The first press turns the button into "Tap again to delete"; the second closes the sheet, removes the item from the Warm-up card and shows an Undo notice. Undo brings the item back in the Warm-up card with its days and its tick.',
  ],
};

export default scenario;
