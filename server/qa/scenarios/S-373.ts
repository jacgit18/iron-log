import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-373', feature: 'Stretches skip and links', title: 'Skipped day edge cases: a day with no warm-up items, and Edit on a skipped day', persona: 'superset-builder', brief: 'stretch-skip-links-steps', edge: true,
  steps: [
    'Open Board, Stretches. On a day that has warm-up items, press Edit, press one item\'s day button so it no longer shows on another day (for example turn off Sat), then press Done.',
    'Go to that other day and tick its Skip box.',
    'On the first day (which has warm-up items), tick Skip, then press the Warm-up\'s Edit.',
    'Press Done, then untick Skip.',
  ],
  expected: [
    'The item\'s note reads "Shows on" followed by the days you left on.',
    'If nothing is on that day the Warm-up says "Nothing on" and the day\'s name, with "Use Edit to change the days." There is no "Skipped with the day" text, because there is nothing to show.',
    'While editing, "Skipped with the day" is hidden and the editor rows show no locked ticks; the name box, description, day buttons and Remove all work.',
    'Back on the list the items are ticked and dimmed again while the day is skipped. After unticking Skip they show the ticks stored before, and the editing you did is kept.',
  ],
};

export default scenario;
