import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-633', feature: 'Skip summary line', title: 'One skipped week, or many skips in one week, shows no summary line', persona: 'heavy-logger', brief: 'skip-summary-line', edge: true,
  steps: [
    'Press Reset on Heavy logger first (switch to another account to do it), then switch back.',
    'On the Board, skip one exercise that has history this week only.',
    'Open Progress and find that exercise in the Exercises list.',
    'Back on the Board, skip a second card of the same exercise on another day of this same week, then look at Progress again.',
  ],
  expected: [
    'Step 3: the card has no "Skipped ... weeks" line.',
    'Step 4: still no line, because several skips in one week count as one week.',
  ],
};

export default scenario;
