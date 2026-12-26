import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-383', feature: 'Stretches board', title: 'Up and Down in the stretch form change the order on the board, saved at once', persona: 'superset-builder', brief: 'feature-map',
  steps: [
    'Board > Stretches. On a day column find the Bands group and note the order of its stretches (for example Scarecrow, then V Raise).',
    'Press the "Edit V Raise" button (the stretch name) to open its form. Find "Order on the board" and press "Move V Raise up".',
    'Press Cancel to close the form without saving.',
    'Look at the Bands group on the day column, then reload the page and look again.',
  ],
  expected: [
    'The form has an "Order on the board" group with two buttons, "Move V Raise up" and "Move V Raise down". Each is easy to hit (44 px).',
    'After the press, "Move V Raise up" goes grey (disabled) because V Raise is now first, and focus moves to "Move V Raise down", which is still active.',
    'A line under the buttons says a move is saved at once and Cancel does not undo it, and Cancel indeed keeps the move.',
    'V Raise now sits above Scarecrow in Bands, and stays there after the reload. No stretch is missing or shown twice in the column.',
  ],
};

export default scenario;
