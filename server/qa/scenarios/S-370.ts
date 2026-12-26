import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-370', feature: 'Stretch progression steps', title: 'The stretch editor has a row per step: name, link, move up and down, remove', persona: 'superset-builder', brief: 'stretch-step-rows',
  steps: [
    'Open Board, Stretches, and tap the name of a stretch to edit it (or press + New stretch). Under "Progression steps" press Add step four times.',
    'Type a name in each row. Give the third row a video link in its "Video link (optional)" box.',
    'Press Down on step 1, then Up on step 4, then Remove on step 2. Press Save.',
    'Open Board, Stretches, find the stretch, press All steps, and reopen the editor.',
  ],
  expected: [
    'Each press adds a row with a name box and a link box. The first row\'s Up and the last row\'s Down are greyed out. Add step is greyed out at 12 rows.',
    'The name box stops at 60 characters while you type.',
    'The rows reorder and the removed one goes. Focus stays on the button you pressed. Save closes the sheet.',
    'The board shows the steps in the new order, the play icon on the line that has a link, and the editor shows the same rows with the link back in its box.',
  ],
};

export default scenario;
