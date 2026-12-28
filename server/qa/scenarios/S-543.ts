import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-543', feature: 'Cardio logging', title: 'One tap on a Pre-workout cardio row logs the planned minutes, it survives a reload, and a second tap undoes it', persona: 'paid-monthly', brief: 'cardio-logging',
  steps: [
    'Open the Program tab, press "+ Add exercise", tick only Day 5, type "Zone 2 bike" in the Exercise box, choose "Cardio" in "Program phase", type "30 min, effort 6" in "Target", choose "Pre-workout" in "Shows on the Board" and press "Save".',
    'Open the Board, Day 5. Find the row in the Pre-workout section.',
    'Tick the box "Log Zone 2 bike with the planned values".',
    'Reload the page and look at the row again.',
    'Untick the box "Zone 2 bike logged. Tap to undo".',
  ],
  expected: [
    'Step 2: the row sits in the Pre-workout section (not Post-workout) and reads "30 min · effort 6".',
    'Step 3: the box is ticked at once, its name becomes "Zone 2 bike logged. Tap to undo" and the line stays "30 min · effort 6"; no sheet opens.',
    'Step 4: the row is still ticked with the same line.',
    'Step 5: the box is empty again and its name is "Log Zone 2 bike with the planned values".',
  ],
};

export default scenario;
