import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-485', feature: 'Merged Board', title: 'On a phone a day\'s Pre-workout stretches are open and Post-workout is a closed bar, each with its count', persona: 'recipe-collector', brief: 'stretch-phone-sections',
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back, so no section choice is remembered. Open Board in a window 375 px wide and pick the Monday day tab.',
    'Read the Pre-workout section above the workout cards, then scroll below the workout cards to the Post-workout section.',
    'Press the Post-workout bar.',
  ],
  expected: [
    'Pre-workout is a bar with a chevron, the name and the number 2 at the right, and below it two stretches show: Arm Circles in the Warm-up group and an Occasional row holding Lunge Reach. There is no separate "Pre-workout" heading above the bar.',
    'Post-workout is one closed bar with a chevron, the name and the number 20 at the right; none of its stretches show, and the bar is a single line (about 44 px tall), not a block of groups.',
    'The Post-workout bar opens and its groups show (Legs with Pigeon Pose and Hamstring stretch, Bands, Back and the others); the chevron changes direction. Pressing it again closes it.',
  ],
};

export default scenario;
