import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-371', feature: 'Stretch progression steps', title: 'Step rows: problems are named by step number, empty rows are ignored, and the current step follows its row', persona: 'superset-builder', brief: 'stretch-step-rows', edge: true,
  steps: [
    'Edit a stretch with at least four steps and set it to step 3 on the board.',
    'In its editor type `ftp://nope` in step 2\'s link box, then clear it and paste a video link into step 2\'s name box.',
    'Fix step 2, press Add step to leave an empty row at the end, press Up on step 3 until it is first, and Save.',
    'Open the editor again and press Remove on every row, then Save.',
  ],
  expected: [
    'The board shows step 3.',
    'A note under the steps says "Step 2: video link should start with http:// or https://", then "Step 2: put the video link in its own box, not in the name". Save with a problem keeps the sheet open.',
    'Save works: the empty row is dropped and the board is on step 1 (the same step, now first).',
    'The stretch is an ordinary one again: no Step n of N marker on the board.',
  ],
};

export default scenario;
