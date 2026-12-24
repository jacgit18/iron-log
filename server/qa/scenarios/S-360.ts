import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-360', feature: 'Stretches board', title: 'Skip box: tick it to skip a day, untick to bring the day back', persona: 'superset-builder', brief: 'stretches-board-consistency',
  steps: [
    'On the Board press Stretches. Look at the right end of a day\'s header.',
    'Tick the Skip box on one day.',
    'Look at the week line (desktop) or the day tabs, then untick the Skip box.',
  ],
  expected: [
    'A Skip box sits at the right end of each day header, in the same place and look as Rest on the Workout board. There is no Skip day button and no ⋯ menu.',
    'The day greys out, its tick-all box is disabled and the day says it is skipped.',
    'The skipped day is not counted for or against the week. Unticking brings the stretches back, with the ticks they had.',
  ],
};

export default scenario;
