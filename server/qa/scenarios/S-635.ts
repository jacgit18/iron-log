import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-635', feature: 'Cardio zones', title: 'A session logged in, above and below the Zone 2 band shows In zone, Above or Below in the Log sheet, the row and the history', persona: 'paid-monthly', brief: 'cardio-zones',
  steps: [
    'Open the Settings tab and type 190 in "Max heart rate (bpm)". Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, Zone 2" in "Target" and press "Save". Open the Board, Day 5.',
    'Tap the name "Zone 2 bike" on the row. Read the line under the heart rate boxes.',
    'Type 145 in "Average heart rate (bpm)". Then type 100. Then type 125.',
    'Press "Save session". Read the row, then reload the page and read it again.',
    'Tap the name "Zone 2 bike" on the row and read the line at the top of the sheet.',
  ],
  expected: [
    'Step 2: the line reads "Zone 2: 114 to 132 bpm" with no chip.',
    'Step 3: with 145 the line ends with the word "Above" and "(from the average heart rate)"; with 100 it ends with "Below"; with 125 it ends with "In zone".',
    'Step 4: the row reads "30 min · 125 bpm · In zone" and still does after the reload.',
    'Step 5: the summary line at the top of the sheet ends "125 bpm · In zone"; if more sessions are listed under Recent, each cardio line there carries its own In zone, Above or Below.',
  ],
};

export default scenario;
