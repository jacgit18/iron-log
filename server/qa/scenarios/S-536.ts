import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-536', feature: 'Cardio logging', title: 'The Cardio Log sheet takes time, effort, distance and heart rate, and the row reads them back after a reload', persona: 'paid-monthly', brief: 'cardio-logging',
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target" and press "Save". Open the Board, Day 5.',
    'Tap the name "Zone 2 bike" on the row (not the tick box). Read the sheet.',
    'Change "Time (minutes)" to 45, type 8.2 in "Distance (km)" and 142 in "Average heart rate (bpm)". Press "Save session".',
    'Reload the page and look at the row, then tap its name again.',
  ],
  expected: [
    'Step 2: the sheet is headed "Zone 2 bike", shows the target, has no weight or reps rows, and has "Time (minutes)" already at 30, "Effort (1 to 10)" at 6, "Distance (km)", "Average heart rate (bpm)" and "Max heart rate (bpm)"; the time also has "5 minutes less" and "5 minutes more" buttons.',
    'Step 3: the sheet closes and the row, now ticked, reads "45 min · effort 6 · 8.2 km · 142 bpm".',
    'Step 4: the row still reads "45 min · effort 6 · 8.2 km · 142 bpm"; tapping the name opens the logged session with "Distance (km)" at 8.2 and a "Save changes" button.',
  ],
};

export default scenario;
