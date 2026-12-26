import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-373', feature: 'Stretches skip and links', title: 'Skipped day edge cases: an item picked for other days, and a day with no warm-up', persona: 'superset-builder', brief: 'stretch-warmup-into-stretch-list', edge: true,
  steps: [
    'Open Board, Stretches. On a day that has warm-up items, tap one item\'s name, set How often to Pick days, make sure every day except Sat is pressed and Sat is not, and press Save.',
    'Go to Saturday and look at its Warm-up. Tick Saturday\'s Skip box and untick it again.',
    'Tick Skip on a day that has warm-up items and look for the Warm-up card and its Add button, then untick Skip.',
  ],
  expected: [
    'The item is missing from Saturday\'s Warm-up and still shows on the days you left on.',
    'If nothing is on Saturday there is no Warm-up card on Saturday at all; the other groups show as usual. Skipping and unskipping Saturday changes nothing stored.',
    'A skipped day shows no Warm-up card, so it has no Add button; after Skip is unticked the card is back with the ticks stored before.',
  ],
};

export default scenario;
