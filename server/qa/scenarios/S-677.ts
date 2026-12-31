import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-677', feature: 'Board tip of the day', title: 'With no pinned tip the Board shows no strip and leaves no gap', persona: 'new-user', brief: 'board-tip-of-the-day', edge: true,
  steps: [
    'Open the Board with this account, which has no tips. Look under the week card.',
    'On the Program tips list (address program/tips), add one tip and leave it unpinned. Open the Board again.',
    'Pin the tip, open the Board (the strip shows), then unpin it and open the Board once more.',
  ],
  expected: [
    'With no tips, and with a tip that is not pinned, no "Pinned tip" strip shows and there is no empty space where it would be: the notices area under the week card looks as it did before.',
    'Pinned, the strip shows that tip; unpinned again, it is gone at once on the next Board visit.',
  ],
};

export default scenario;
