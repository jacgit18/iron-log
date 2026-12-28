import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-538', feature: 'Cardio logging', title: 'A target with no minutes: ticking the row opens the Log sheet and logs nothing by itself', persona: 'paid-monthly', brief: 'cardio-logging', edge: true,
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "easy pace" in "Target" and press "Save". Open the Board, Day 5.',
    'Tick the box "Log Zone 2 bike with the planned values".',
    'Press "Cancel".',
    'Tick the box again, type 20 in "Time (minutes)" and press "Save session".',
  ],
  expected: [
    'Step 1: the row reads "easy pace".',
    'Step 2: the Log sheet opens with "Time (minutes)" empty; the box behind it is still unticked (nothing was logged as a guess).',
    'Step 3: the sheet closes, the box is unticked and the row still reads "easy pace".',
    'Step 4: the sheet closes, the box is ticked and the row reads "20 min".',
  ],
};

export default scenario;
