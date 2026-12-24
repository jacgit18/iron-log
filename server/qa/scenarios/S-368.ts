import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-368', feature: 'Stretch progression steps', title: 'Each progression step can have its own video link, shown as a play icon', persona: 'superset-builder', brief: 'stretch-step-links',
  steps: [
    'Open Program, Stretches, and edit a stretch (or add one). Add three steps with Add step; give the second a video link such as a YouTube address.',
    'Save, then open Board, Stretches and find the stretch. Press Next until it is on the second step.',
    'Press All steps.',
    'Tap the play icon beside the step, and the one on its line in the list.',
  ],
  expected: [
    'Each step is a row with its name, a "Video link (optional)" box, and Move up, Move down and Remove buttons. Add step adds a row, up to 12.',
    'The step line shows "Step 2 of 3 · name" and a round play icon beside it. On steps 1 and 3 there is no icon.',
    'Only the second line of the list has a play icon. The stretch\'s own play icon on its day row is still there.',
    'The video opens in a new tab. The icon is easy to hit (44 px) and a screen reader announces the site, the step number and the step name.',
  ],
};

export default scenario;
