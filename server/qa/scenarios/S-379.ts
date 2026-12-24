import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-379', feature: 'Stretches board', title: 'Tap a stretch to edit or delete it, and Undo brings it back', persona: 'superset-builder', brief: 'stretch-board-add-no-library', edge: true,
  steps: [
    'Board > Stretches. Tap a stretch\'s name (for example Scarecrow).',
    'Change its note, press Save, and read the row.',
    'Tap the name again, press Delete, then Tap again to delete. Read the notice that appears and press Undo.',
  ],
  expected: [
    'The form opens titled Edit stretch with its group, link, note and How often filled in.',
    'The new note shows under the stretch on every day it is on.',
    'The stretch leaves every day with a Removed notice and an Undo button; Undo puts it back where it was.',
  ],
};

export default scenario;
