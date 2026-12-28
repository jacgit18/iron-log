import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-545', feature: 'Cardio logging', title: 'A bad time, effort or heart rate in the Cardio Log sheet is refused with a sentence and nothing is saved', persona: 'paid-monthly', brief: 'cardio-logging', edge: true,
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min" in "Target" and press "Save". Open the Board, Day 5 and tap the name "Zone 2 bike" on the row.',
    'Type 2000 in "Time (minutes)" and press "Save session".',
    'Type 30 in "Time (minutes)", 142 in "Average heart rate (bpm)" and 120 in "Max heart rate (bpm)", then press "Save session".',
    'Type 11 in "Effort (1 to 10)", clear "Max heart rate (bpm)" and press "Save session".',
  ],
  expected: [
    'Step 2: the sheet stays open and a notice reads "Time must be between 1 and 1440 minutes."',
    'Step 3: the sheet stays open and the notice reads "Max heart rate cannot be below the average."',
    'Step 4: the sheet stays open and the notice reads "Effort must be a whole number from 1 to 10."; the row behind is still unticked and reads "30 min".',
  ],
};

export default scenario;
