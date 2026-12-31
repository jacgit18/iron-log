import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-661', feature: 'Board tip of the day', title: 'See all opens the tips list, and the hide control hides the strip for today only', persona: 'new-user', brief: 'board-tip-of-the-day',
  steps: [
    'On the Program tips list (address program/tips), add one tip and pin it.',
    'Open the Board and find the "Pinned tip" strip under the week card.',
    'Tap "See all".',
    'Press Back, then use the strip\'s small hide control (the one that hides it for today).',
    'Reload the page and look under the week card.',
    'Another day, open the Board again.',
  ],
  expected: [
    '"See all" opens the tips list at program/tips; Back returns to the Board with the strip still there.',
    'After the hide control the strip disappears and the rest of the Board does not shift except for the strip\'s own space.',
    'After a reload the strip is still hidden the same day.',
    'The next calendar day the strip is back. (Hiding is stored on this device only: another device still shows the strip.)',
  ],
};

export default scenario;
