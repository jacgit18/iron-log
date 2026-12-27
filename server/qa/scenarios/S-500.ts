import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-500', feature: 'Ideas to try', title: 'A stretch idea can be edited from its name and deleted with two taps, with Undo', persona: 'new-user', brief: 'ideas-to-try-one-section', edge: true,
  steps: [
    'On the Board press Stretches in the Ideas to try switch, press "+ Add idea", type "Cossack Squat" in Name and press Save.',
    'Press the name Cossack Squat on its card. Read the sheet title and Name, then Cancel.',
    'Press the ⋯ button on the card and read the menu.',
    'Press Delete once, read the card, then press it again.',
    'Press Undo in the notice that shows.',
  ],
  expected: [
    'The sheet is titled "Edit idea" and Name holds "Cossack Squat".',
    'The menu shows Edit, To my stretches and Delete, in that order.',
    'After the first press the card reads "Will be deleted · tap Delete again" and the button reads "Tap again to delete"; after the second the card is gone and the list shows "Stretches you saw somewhere and want to test. Keep them here, then add them to a day."',
    'Undo puts the Cossack Squat card back and the switch reads "Stretches · 1".',
  ],
};

export default scenario;
