import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-770', feature: 'Planned-sets label and less text', title: 'The muscle chart on Progress says its sets are planned, in the list and for one muscle', persona: 'heavy-logger', brief: 'ui-copy-trim',
  steps: [
    'Open Progress and go to the muscle chart (below 1280 px scroll down past Weekly history; from 1280 px press Muscles in the rail).',
    'Read the heading of the list beside or under the body figures, and the line under the heading.',
    'Press the first bar in that list and read the sentence under the muscle name.',
    'Press Close.',
  ],
  expected: [
    'The heading reads "Planned sets per week" and the line under it reads "Counted from your program, not from what you have logged. Tap a muscle to see its exercises."',
    'The muscle\u2019s sentence starts "About", then a number, then "planned sets a week".',
    'Close brings back the list under the same heading.',
  ],
};

export default scenario;
