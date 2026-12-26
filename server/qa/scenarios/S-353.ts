import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-353', feature: 'Turn off an exercise', title: 'Switching a card off removes it from the Board and its count, and switching it on brings it back', persona: 'paid-monthly', brief: 'turn-off-exercise',
  steps: [
    'Open the Board and note Day 1\'s exercise count (for example 0/10 exercises on a desktop, or the D1 tab on a phone).',
    'Open the Program tab, Day 1, and flip the switch on the first row (named "Show <exercise> on the board").',
    'Look at the row, then open the Board again.',
    'Back on the Program tab, flip the same switch on again, or use the row\'s more menu and choose Turn on.'
  ],
  expected: [
    'The row is dimmed and shows an "Off the board" pill; the switch reads off.',
    'The Board no longer shows that card and Day 1\'s total is one lower (for example 0/9).',
    'After turning it on, the card is back in its place and the total is back to the first number.'
  ],
};

export default scenario;
