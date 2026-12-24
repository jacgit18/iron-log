import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-368', feature: 'Stretch progression steps', title: 'Each progression step can have its own video link, shown as a play icon', persona: 'superset-builder', brief: 'stretch-step-links',
  steps: [
    'Open Board, Stretches, and tap the name of a stretch to edit it (or press + New stretch). In "Progression steps" press Add step three times and type a name in each row, easiest first. In the second row\'s "Video link (optional)" box put a video link (for example `https://youtu.be/abc`).',
    'Save, then open Board, Stretches and find the stretch. Press Next until it is on the second step.',
    'Press All steps.',
    'Tap the play icon beside the step, and the one on its line in the list.',
  ],
  expected: [
    'Each step is its own row with a name box and a link box. When you reopen the stretch, the link shows in the second row\'s link box.',
    'The marker shows the caption "STEP 2 OF 3", the second step\'s name as the headline, and a round play icon beside it. On steps 1 and 3 there is no icon.',
    'Only the second line of the list has a play icon. The stretch\'s own play icon on its day row is still there.',
    'The video opens in a new tab. The icon is easy to hit (44 px) and a screen reader announces the site, the step number and the step name.',
  ],
};

export default scenario;
