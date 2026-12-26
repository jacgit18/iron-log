import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-478', feature: 'Merged Board', title: 'Stretches to try sits below the last Board day and still adds a stretch to a day', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board on a desktop-width window and scroll below the seven day columns. Find Stretches to try.',
    'Press + Add stretch, type "Cossack Squat" as the name and press Save.',
    'On its card set Add to to Monday and press Add, then read Day 2 (Monday) from the top.',
    'On the card press To my stretches, read the form, then press Cancel.',
  ],
  expected: [
    'A Stretches to try heading with a + Add stretch button sits below the days (and below the workout Experiments list, if the page has one), with no Workout and Stretches buttons above.',
    'The card Cossack Squat shows.',
    'The card says "On Monday this week" and Monday starts with an "Added for this day" card holding Cossack Squat, above Pre-workout.',
    'The form opens titled Add Cossack Squat to my stretches with the name filled in; Cancel closes it and the card stays.',
  ],
};

export default scenario;
