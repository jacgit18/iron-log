import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-648', feature: 'Cardio zones', title: 'Progress, Cardio shows how many sessions stayed in the target zone', persona: 'paid-monthly', brief: 'cardio-zones',
  steps: [
    'Open the Settings tab and type 190 in "Max heart rate (bpm)". Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, Zone 2" in "Target" and press "Save". Open the Board, Day 5.',
    'Tap the name "Zone 2 bike", type 125 in "Average heart rate (bpm)" and press "Save session".',
    'Open the Progress tab and find the "Cardio" section and the "Zone 2 bike" block.',
  ],
  expected: [
    'Step 3: the block has the line "In Zone 2 for 1 of 1 session" followed by "(from each average heart rate, against today\'s target)" and a chart under it; with only one session the chart says "Two sessions with a heart rate show the in-zone trend."',
    'Step 3: a cardio exercise without a zone target, or with no heart rate logged, has no "In Zone" line.',
  ],
};

export default scenario;
