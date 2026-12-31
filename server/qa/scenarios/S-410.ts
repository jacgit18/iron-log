import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-410', feature: 'Tips library', title: 'Delete a tip in two taps and bring it back with Undo', persona: 'new-user', brief: 'tips-library',
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch. Add a tip with the Title "Breathe out on the way up" and the Text "Exhale while pushing."',
    'Open the tip and press Edit, then press Delete once.',
    'Press the button, now reading "Tap again to delete".',
    'Press Undo in the notice that appears.',
    'Delete the tip again (two taps), then press Library in the switch, then Tips · n again.',
  ],
  expected: [
    'The first Delete tap does not remove the tip; the button changes to "Tap again to delete".',
    'The second tap closes the sheet, the row is gone, and a notice offers Undo (and Dismiss).',
    'Undo puts "Breathe out on the way up" back with its text unchanged.',
    'After the second delete and pressing Library and then Tips · n again, the Undo notice is gone and the tip stays deleted.',
  ],
};

export default scenario;
