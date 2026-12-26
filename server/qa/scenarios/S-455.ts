import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-455', feature: 'program-stretches', title: 'An old Warm-up stretch with no stored phase reads as Pre-workout, stays that way after Edit and Save, and moves when you tap Move to post-workout', persona: 'recipe-collector', brief: 'stretches-in-program-tab', edge: true,
  steps: [
    'On a desktop-width window open the Program tab and tap Day 2 (Monday). Find Arm Circles under Pre-workout, in the Warm-up group.',
    'Tap Edit on the Arm Circles row. Look at the Phase field and tap Save without changing anything.',
    'Tap Move to post-workout on the Arm Circles row.',
    'Tap Edit on the Arm Circles row again and look at the Phase field, then tap Cancel. Reload the page, open the Program tab, tap Day 2 and look at where Arm Circles is.',
  ],
  expected: [
    'Arm Circles is under Pre-workout with Mon, Wed, Fri as its how-often text.',
    'Phase shows Dynamic pressed, with neither button changed by you. After Save Arm Circles is still under Pre-workout in the Warm-up group.',
    'Arm Circles leaves Pre-workout and is listed under Post-workout on Monday, still with Mon, Wed, Fri.',
    'Phase now shows Static pressed. After the reload Arm Circles is still under Post-workout on Monday.',
  ],
};

export default scenario;
