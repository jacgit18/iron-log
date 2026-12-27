import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-489', feature: 'Merged Board', title: 'Inside an open phone section the groups, Collapse all and the Occasional row still fold, and the section has no Add stretch row', persona: 'recipe-collector', brief: 'stretch-phone-sections', edge: true,
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back. Open Board in a window 375 px wide, pick the Monday day tab and press the Post-workout bar to open it.',
    'Scroll to the end of the Post-workout section and read the buttons there.',
    'Press the Bands header, then press Collapse all.',
    'Press Expand all, then press the Occasional row and read what opens.',
    'Press the Post-workout bar to close it, then open it again.',
  ],
  expected: [
    'The groups show (Legs, Bands, Back, Squatting and Standing) and an Occasional row at the end.',
    'The end of the section has Collapse all and no Add stretch button (the + is on the bar). Collapse all sits at the right edge.',
    'Bands folds to its header with its count (2). Collapse all folds every group and the button reads Expand all.',
    'Every group is open again and the button reads Collapse all. The Occasional row opens and lists the occasional groups with their counts.',
    'Closing hides all of it; opening it again shows the groups exactly as you left them (Occasional still open, the groups open).',
  ],
};

export default scenario;
