import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-571', feature: 'Cardio logging', title: 'A ticked cardio row that is skipped and then undone comes back ticked', persona: 'paid-monthly', brief: 'cardio-skip', edge: true,
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike", choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target", choose "Pre-workout" in "Shows on the Board" and press "Save". Open the Board, Day 5.',
    'Tick the box "Log Zone 2 bike with the planned values".',
    'Press "Skip" on the row.',
    'Press "Undo" on the notice "Skipped Zone 2 bike for this week.".',
    'Reload the page and look at the row.',
  ],
  expected: [
    'Step 2: the box is ticked and its name becomes "Zone 2 bike logged. Tap to undo".',
    'Step 3: the row is struck through and reads "Skipped for this week", in the Pre-workout section; it has no tick.',
    'Step 4: the row is back with its tick box ticked and the line "30 min · effort 6".',
    'Step 5: the row is still ticked and not skipped.',
  ],
};

export default scenario;
