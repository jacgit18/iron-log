import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-541', feature: 'Cardio logging', title: 'Progress gets a Cardio section once a session is logged, with no chart for data you did not enter', persona: 'paid-monthly', brief: 'cardio-logging',
  steps: [
    'Open the Progress tab and look for a heading "Cardio".',
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target" and press "Save".',
    'Open the Board, Day 5, tick the box "Log Zone 2 bike with the planned values", then open the Progress tab and find the "Cardio" heading (on the Exercises page if Progress shows tiles).',
  ],
  expected: [
    'Step 1: there is no "Cardio" heading.',
    'Step 3: a "Cardio" section appears; "Minutes per week" shows its note "Two weeks with cardio show a trend." until a second week has cardio; "Zone 2 bike · 1 session" is listed with one entry under "Recent Zone 2 bike sessions" reading "30 min · effort 6"; no "Pace, minutes per km (lower is faster)" chart and no heart-rate chart, because no distance or heart rate was logged.',
  ],
};

export default scenario;
