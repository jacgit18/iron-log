import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-456', feature: 'Stretches reference list', title: 'The Stretches page is a plain list: nothing to tick, skip, count or swipe, and no progress line', persona: 'recipe-collector', brief: 'stretch-reference-list',
  steps: [
    'On a desktop-width window (1280 px) open Board and press Stretches. Look at the top card, then at Monday: its header, the Pre-workout and Post-workout headings, the group headers and the rows.',
    'Narrow the window to phone width (375 px) and look at the card with the day tabs and the day shown.',
    'On a phone-width window drag a group card sideways with the mouse or a finger.',
  ],
  expected: [
    'There is no tick box anywhere: not on a row, a group, a section or beside the day name. There is no Skip box at the right end of the day header, no "n/n" count on a header and no "N of 7 days done" progress line or bar. The top card holds only the week dates and + New stretch.',
    'The seven day tabs show only the weekday (Sun to Sat): no count and no check mark.',
    'Nothing happens: the card does not move and nothing gets ticked.',
  ],
};

export default scenario;
