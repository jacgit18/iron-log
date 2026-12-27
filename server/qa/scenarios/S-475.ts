import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-475', feature: 'Merged Board', title: 'The Board has no Workout and Stretches switch, and no + New stretch button', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board on a desktop-width window (above 700 px) and read the top of the page above the week card.',
    'Look in the week card and under the Day 2 (Monday) Post-workout section for any button that makes a new stretch, then read how a stretch row looks, for example Hamstring stretch, and press its name.',
    'Press Add stretch at the end of the Monday Post-workout section, then press Cancel.',
  ],
  expected: [
    'There are no Workout and Stretches buttons: the page starts with the week card, and the days (Pre-workout, workout cards, Post-workout) are the only Board screen.',
    'There is no + New stretch button. A stretch name is plain text, not a button: pressing it opens nothing.',
    'The Add stretch button opens the stretch form and Cancel closes it.',
  ],
};

export default scenario;
