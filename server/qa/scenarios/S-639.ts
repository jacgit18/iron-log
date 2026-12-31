import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-639', feature: 'Cardio zones', title: 'A typed max heart rate below a logged max is used and the field notes the higher logged number', persona: 'paid-monthly', brief: 'cardio-zones', edge: true,
  steps: [
    'Open the Settings tab and make sure "Max heart rate (bpm)" is empty (press "Clear" if not).',
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, Zone 2" in "Target" and press "Save". Open the Board, Day 5, tap the name "Zone 2 bike", type 140 in "Average heart rate (bpm)" and 210 in "Max heart rate (bpm)", and press "Save session".',
    'Open the Settings tab and read the line under "Max heart rate (bpm)".',
    'Type 180 in "Max heart rate (bpm)" and read the line again. Open the Board, Day 5, read the row, then tap the name "Zone 2 bike" and read the zone line under the heart rate boxes.',
  ],
  expected: [
    'Step 3: the line reads "Using 210, the highest max heart rate you logged. Type your own to replace it."',
    'Step 4: the line reads "Using 180. You logged 210, above this." as a note, not an error; the row reads "30 min · 140 bpm · max 210 bpm · Above" (140 is Zone 3 of 180); the sheet shows "Zone 2: 108 to 125 bpm" followed by "Above".',
  ],
};

export default scenario;
