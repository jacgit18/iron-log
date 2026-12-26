import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-433', feature: 'Stretches warm-up', title: 'The warm-up is a group card and its count button ticks the whole warm-up', persona: 'heavy-logger', brief: 'stretch-warmup-group-occasional',
  steps: [
    'Board > Stretches. Pick a day and look at the Warm-up card above the stretch groups. Read its count and look for an Add button in its header.',
    'Tick one warm-up item with its tick box. Read the count again.',
    'Press the count (for example 1/4) in the Warm-up header.',
    'Press the count again.',
  ],
  expected: [
    'The card is called Warm-up, drawn like the stretch groups, with each item as a row (tick box, name, a play icon only if it has a link, a note line if it has one), an Add button and a count such as 0/4.',
    'The count goes up by one (1/4).',
    'Every warm-up item on that day is ticked and the count reads 4/4 (the card takes the done look).',
    'Every item is unticked and the count reads 0/4.',
  ],
};

export default scenario;
