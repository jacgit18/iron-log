import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-645', feature: 'Cardio zones', title: 'A range target such as "Zone 2 to 3" names no zone: no band, no chip, no zone hint', persona: 'paid-monthly', brief: 'cardio-zones', edge: true,
  steps: [
    'Open the Settings tab and type 190 in "Max heart rate (bpm)".',
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, Zone 2 to 3" in "Target" and press "Save". Open the Board, Day 5 and read the row.',
    'Tap the name "Zone 2 bike", type 125 in "Average heart rate (bpm)" and look under the heart rate boxes.',
  ],
  expected: [
    'Step 2: the row reads "30 min" with no zone name and no bpm band.',
    'Step 3: there is no zone line under the heart rate boxes and no In zone, Above or Below chip.',
  ],
};

export default scenario;
