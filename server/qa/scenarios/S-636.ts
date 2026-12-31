import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-636', feature: 'Cardio zones', title: 'With no max heart rate set, a Zone 2 target says to set one and a session gets no In zone chip', persona: 'paid-monthly', brief: 'cardio-zones', edge: true,
  steps: [
    'Open the Settings tab and make sure "Max heart rate (bpm)" is empty (press "Clear" if not).',
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, Zone 2" in "Target" and press "Save". Open the Board, Day 5 and tap the name "Zone 2 bike".',
    'Type 125 in "Average heart rate (bpm)" (leave "Max heart rate (bpm)" empty) and press "Save session".',
    'Read the row.',
  ],
  expected: [
    'Step 2: under the heart rate boxes the line reads "Zone 2. Set your max heart rate in Settings to see the band."',
    'Step 3: the line stays the same, with no In zone, Above or Below next to it; nothing blocks the save.',
    'Step 4: the row reads "30 min · 125 bpm" with no chip.',
  ],
};

export default scenario;
