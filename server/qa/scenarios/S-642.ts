import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-642', feature: 'Cardio zones', title: 'A "Zone 2" target shows its bpm band on the Board cardio row once a max heart rate is set', persona: 'paid-monthly', brief: 'cardio-zones',
  steps: [
    'Open the Settings tab and make sure "Max heart rate (bpm)" is empty (press "Clear" if not).',
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, Zone 2" in "Target" and press "Save". Open the Board, Day 5 and read the row.',
    'Open the Settings tab, type 190 in "Max heart rate (bpm)", then open the Board, Day 5 and read the row again.',
    'Tick the box on the row.',
  ],
  expected: [
    'Step 2: the "Zone 2 bike" row reads "30 min · Zone 2" with no bpm numbers (if the account has logged a max heart rate before, a band may already show).',
    'Step 3: the row reads "30 min · Zone 2 · 114 to 132 bpm".',
    'Step 4: the box ticks at once and logs only the 30 minutes; the row reads "30 min" with no In zone, Above or Below, because no heart rate was logged.',
  ],
};

export default scenario;
