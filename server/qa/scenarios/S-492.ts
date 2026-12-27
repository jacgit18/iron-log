import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-492', feature: 'Merged Board', title: 'A section with no stretches is one thin row with a +, not a heading, a note and an Add button', persona: 'new-user', brief: 'stretch-phone-sections', edge: true,
  steps: [
    'Open Board in a window 375 px wide on New user (it has no stretches of its own, so it shows the app\'s default list, which is all Post-workout). Look at the Pre-workout section above the workout cards.',
    'Press the + in that row. Read the Phase buttons, then press Cancel.',
    'Look at the Post-workout bar further down.',
  ],
  expected: [
    'Pre-workout is one thin row reading "Pre-workout · none today" with a + at its right. There is no "Nothing pre-workout on" line and no Add stretch button under it, and the row has no chevron and opens nothing when you press its name.',
    'The stretch form opens with Dynamic highlighted; Cancel closes it and the row stays as it was.',
    'Post-workout is a closed one-line bar with the number 17 at the right.',
  ],
};

export default scenario;
