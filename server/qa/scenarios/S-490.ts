import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-490', feature: 'Merged Board', title: 'The section bars are phone only: at 700 px and wider the full sections show whatever you chose on the phone', persona: 'recipe-collector', brief: 'stretch-phone-sections', edge: true,
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back. Open Board in a window 375 px wide, pick the Monday day tab, close the Pre-workout bar and leave Post-workout closed.',
    'Widen the window to 1280 px and look at Day 2 (Monday).',
    'Narrow the window back to 375 px and pick the Monday day tab.',
  ],
  expected: [
    'Both bars are closed, each one line with its count.',
    'There are no bars. Monday shows a Pre-workout heading with its groups and an Add stretch button, and a Post-workout heading with its groups open, with an Add stretch button and Collapse all at the end, exactly as before.',
    'Pre-workout and Post-workout are closed bars again, as you left them.',
  ],
};

export default scenario;
