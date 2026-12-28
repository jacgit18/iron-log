import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-542', feature: 'Cardio logging', title: 'A cardio exercise added in the Program shows as one thin row in Post-workout, not as a workout card', persona: 'paid-monthly', brief: 'cardio-logging',
  steps: [
    'Open the Board, Day 5, and note the exercise cards and the day\'s count.',
    'Open the Program tab and press "+ Add exercise". Tick only Day 5.',
    'Type "Zone 2 bike" in the Exercise box. Open "Program phase" and choose "Cardio". Look at the fields beside it.',
    'In "Target" type "30 min, effort 6". In "Shows on the Board" leave "Post-workout". Press "Save".',
    'Open the Board and look at Day 5.',
  ],
  expected: [
    'Step 3: "Weight (lb)" and the Bodyweight box disappear, "Sets × reps" becomes "Target", and a "Shows on the Board" list appears with "Pre-workout" and "Post-workout".',
    'Step 4: the sheet closes with no error.',
    'Step 5: there is no "Zone 2 bike" workout card among the cards; under the cards, in the Post-workout section, there is one thin row with a tick box, the name "Zone 2 bike" and the line "30 min · effort 6"; the Pre-workout section has no cardio row; the day\'s count is the same as in step 1.',
  ],
};

export default scenario;
