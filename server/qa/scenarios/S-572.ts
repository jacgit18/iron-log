import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-572', feature: 'Cardio logging', title: 'Skipping a cardio row that already has a session logged keeps the session and undoes cleanly', persona: 'paid-monthly', brief: 'cardio-skip', edge: true,
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target" and press "Save". Open the Board, Day 5.',
    'Tap the name "Zone 2 bike" (not the tick box), change "Time (minutes)" to 45 and press "Save session".',
    'Press "Skip" on the row.',
    'Press "Undo" on the notice "Skipped Zone 2 bike for this week.".',
    'Tap the name "Zone 2 bike" again.',
  ],
  expected: [
    'Step 2: the row, now ticked, reads "45 min · effort 6".',
    'Step 3: the row is struck through and reads "Skipped for this week"; the notice "Skipped Zone 2 bike for this week." shows with "Undo".',
    'Step 4: the row is back, ticked, reading "45 min · effort 6".',
    'Step 5: the sheet opens on the logged session with "Time (minutes)" at 45 and a "Save changes" button: the logged session was not lost.',
  ],
};

export default scenario;
