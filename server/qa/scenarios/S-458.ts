import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-458', feature: 'Stretches reference list', title: 'A group folds shut from its header, stays shut after a reload on every day, and opens again', persona: 'recipe-collector', brief: 'stretch-reference-list',
  steps: [
    'On a desktop-width window (1280 px) open Board, Stretches. Look at the Warm-up group on Monday (Arm Circles is in it, and also on Wednesday and Friday). Read its header.',
    'Tap the Warm-up header on Monday.',
    'Look at the Warm-up group on Wednesday and Friday, and at the other groups on Monday.',
    'Reload the page, open Board, Stretches again and look at the Warm-up group on Monday and Wednesday.',
    'Tap the Warm-up header on Monday again, then reload and look once more.',
  ],
  expected: [
    'The header is one button across the card (at least 44 px tall): a chevron, the name Warm-up and, at the right end, the number of stretches in it (for example 1). The group is open and shows its rows.',
    'The rows hide and only the header stays; its chevron turns to point right and a screen reader says it is collapsed.',
    'Warm-up is shut on Wednesday and Friday too (the same group on every day). The other groups on Monday stay open.',
    'After the reload Warm-up is still shut on Monday and Wednesday.',
    'The rows come back, and after the reload Warm-up is open on every day. (The fold is remembered on this browser only, nothing is synced.)',
  ],
};

export default scenario;
