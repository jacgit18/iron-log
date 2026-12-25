import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-372', feature: 'Stretches skip and links', title: 'Skipping a day shows its warm-up done and locked, and unticking Skip brings back the old ticks', persona: 'superset-builder', brief: 'stretch-skip-links-steps',
  steps: [
    'Open Board, Stretches, pick a day and look at its Warm-up card. If it says "No warm-up yet. Use Add to add one.", press Add twice (type a name, press Save) to add two items. Tick the first warm-up item only.',
    'Tick the Skip box in that day\'s header.',
    'Try to tick or untick a warm-up item, and press the count button.',
    'Untick the box (it now reads "Skipped").',
  ],
  expected: [
    'The Warm-up card lists the items with the first one ticked and the second not.',
    'The header box reads "Skipped" and the Warm-up card header shows "Skipped with the day". Every warm-up item is ticked, dimmed and its name crossed out. The day shows "Skipped. It doesn\u2019t count for or against this week."',
    'The warm-up ticks cannot be changed, and the count button is disabled.',
    'The warm-up goes back to exactly what you had: the first item ticked and the second not, and the "Skipped with the day" text is gone.',
  ],
};

export default scenario;
