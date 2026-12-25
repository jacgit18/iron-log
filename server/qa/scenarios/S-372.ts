import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-372', feature: 'Stretches skip and links', title: 'Skipping a day hides its warm-up with the other groups, and unticking Skip brings back the old ticks', persona: 'superset-builder', brief: 'stretch-warmup-into-stretch-list',
  steps: [
    'Open Board, Stretches, pick a day that has a Warm-up card with two or more items. Tick the first warm-up item only.',
    'Tick the Skip box in that day\'s header.',
    'Untick the box (it now reads "Skipped").',
  ],
  expected: [
    'The Warm-up card lists the items with the first one ticked and the others not.',
    'The header box reads "Skipped". The Warm-up card and every stretch group are hidden and the day shows "Skipped. It doesn’t count for or against this week."',
    'The Warm-up card is back with exactly what you had: the first item ticked and the others not.',
  ],
};

export default scenario;
