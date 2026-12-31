import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-632', feature: 'Skip summary line', title: 'An exercise skipped in 2 or more of the last 8 weeks shows one summary line on its Progress card', persona: 'heavy-logger', brief: 'skip-summary-line',
  steps: [
    'Press Reset on Heavy logger first (switch to another account to do it), then switch back.',
    'On the Board, skip one exercise that has history (for example a bench press card) this week.',
    'Go back one week with the week arrows and skip the same exercise there too.',
    'Open Progress and find that exercise in the Exercises list.',
  ],
  expected: [
    'Step 4: the exercise card has one muted line under Last, Best and Sessions that reads "Skipped 2 of the last 8 weeks", above any goal lines. Last, Sessions and the chart are unchanged and there is no row per skip.',
  ],
};

export default scenario;
