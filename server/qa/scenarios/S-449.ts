import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-449', feature: 'program-stretches', title: 'Each Program day shows the stretches of its weekday under Pre-workout and Post-workout, with the shared-list note', persona: 'recipe-collector', brief: 'stretches-in-program-tab',
  steps: [
    'On a desktop-width window open the Program tab. Day 1 is open. Look under the exercise list.',
    'Tap Day 2 in the day tabs and look at the Stretches section again.',
    'Tap Day 3 and look at the Pre-workout section.',
  ],
  expected: [
    'A section headed "Stretches · Sunday" with the line "Shared by every program: a change here changes them all." Pre-workout shows "Nothing pre-workout on Sunday" and Post-workout lists its stretches (Scarecrow among them). Each section has a + Add stretch button.',
    'The heading reads "Stretches · Monday". Pre-workout now has a Warm-up group with Arm Circles (it is on Mon, Wed and Fri). Leg Swings (Tue and Thu) is not listed. Each row shows its name, how often it shows, an Edit button, a Move to post-workout (or pre-workout) button and Move up and Move down buttons.',
    'The heading reads "Stretches · Tuesday" and Pre-workout lists Leg Swings and no longer Arm Circles.',
  ],
};

export default scenario;
