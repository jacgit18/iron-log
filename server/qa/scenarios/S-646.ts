import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-646', feature: 'Cardio zones', title: 'A session logged with no heart rate against a Zone 2 target shows no chip', persona: 'paid-monthly', brief: 'cardio-zones', edge: true,
  steps: [
    'Open the Settings tab and type 190 in "Max heart rate (bpm)".',
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, Zone 2" in "Target" and press "Save". Open the Board, Day 5 and tap the name "Zone 2 bike".',
    'Leave "Average heart rate (bpm)" empty and press "Save session". Read the row.',
    'Tap the name "Zone 2 bike" again and read the summary line at the top of the sheet.',
  ],
  expected: [
    'Step 3: the row reads "30 min" with no In zone, Above or Below.',
    'Step 4: the summary line ends with "30 min" and carries no chip.',
  ],
};

export default scenario;
