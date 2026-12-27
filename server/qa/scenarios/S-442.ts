import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-442', feature: 'Stretches warm-up', title: 'Warm-ups count in the day total, so a day reads full only when the Warm-up and every stretch group are ticked', persona: 'heavy-logger', brief: 'stretch-warmup-into-stretch-list',
  steps: [
    'Use a desktop width and the current week. Open Board, Stretches and look at today\'s column (it has a Warm-up card). Tick every stretch group on that day (their count buttons) but leave the Warm-up card unticked. Read the day tab\'s count and the week card\'s progress line ("Today n of m", which shows only on the desktop week card, for the current week and today\'s column).',
    'Press the count button of the Warm-up card. Read the day tab\'s count and "Today n of m" again.',
    'Untick one warm-up item. Read the counts, then press the day\'s "Mark all of <day> done" checkbox.',
  ],
  expected: [
    'The day is not full: the day tab and "Today" count less than the total, and the difference is the warm-up items.',
    'All warm-up items tick, the day tab and "Today" read full (for example 9 of 9) and the day counts as done in the week progress.',
    'Unticking one warm-up item drops the day back to one short of full. Pressing "Mark all of <day> done" then ticks that warm-up item together with anything else open and the day reads full again.',
  ],
};

export default scenario;
