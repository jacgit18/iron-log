import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-806', feature: 'Program tab clarity', title: 'While the rest timer runs, + New program stays in the Program header', persona: 'superset-builder', brief: 'floating-buttons', edge: true,
  steps: [
    'On a phone at least 390 px wide (or a window from 390 to 700 px), open the Board and press the round "Rest timer" button at the bottom right.',
    'Open the Program tab while the timer bar is still counting.',
    'Press "+ New program" in the top card.',
    'Press "Cancel", then press "Stop" on the timer bar.',
  ],
  expected: [
    'Step 2: the timer bar shows and "+ New program" is still in the top card, not covered by the bar.',
    'Step 3: the sheet "Create a program" opens.',
    'Step 4: the sheet closes, the timer bar goes, and "+ New program" is still in the card.',
  ],
};

export default scenario;
