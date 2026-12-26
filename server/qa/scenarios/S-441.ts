import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-441', feature: 'Stretches warm-up', title: 'On a phone, a swipe right on the Warm-up card ticks the whole group and a swipe back clears it', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list', device: true,
  steps: [
    'On your phone open Board, Stretches and pick a day that has a Warm-up card with two or more items, none ticked.',
    'Put a finger on the Warm-up card (not on a tick box or a button) and swipe right about a third of the screen, then lift.',
    'Swipe left on the same card.',
    'Swipe right again, then make a short or mostly vertical swipe on the card.',
  ],
  expected: [
    'Nothing is ticked and the card is not marked done.',
    'Every warm-up item is ticked, the count reads all done (for example 3/3) and the card takes the done look, as a stretch group card does.',
    'Every item is unticked again and the count reads 0 of the total.',
    'The swipe right ticks them all once more. A short or vertical swipe changes nothing and the page still scrolls.',
  ],
};

export default scenario;
