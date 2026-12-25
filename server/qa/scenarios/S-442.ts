import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-442', feature: 'Stretches warm-up', title: 'Warm-ups count in the day total, so a day reads full only when the Warm-up and every stretch group are ticked', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list',
  steps: [
    'Open Board, Stretches and pick a day with a Warm-up card. Tick every stretch group on that day (their count buttons) but leave the Warm-up card unticked. Read the day tab\'s count and the week card\'s progress line ("Today n of m").',
    'Press the count button of the Warm-up card.',
    'Press the day\'s tick-all control if the board shows one (or untick one warm-up item) and read the counts again.',
  ],
  expected: [
    'The day is not full: the day tab and "Today" count less than the total, and the difference is the warm-up items.',
    'All warm-up items tick, the day tab and "Today" read full (for example 9 of 9) and the day counts as done in the week progress.',
    'Tick-all ticks the Warm-up group together with the stretches; unticking one warm-up item drops the day back to one short of full.',
  ],
};

export default scenario;
