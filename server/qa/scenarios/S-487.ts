import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-487', feature: 'Merged Board', title: 'The + on a section bar opens the stretch form in that phase, even when the section is closed', persona: 'recipe-collector', brief: 'stretch-phone-sections',
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back. Open Board in a window 375 px wide and pick the Monday day tab.',
    'Press the + at the right of the Post-workout bar (its name is "Add stretch, Post-workout, Monday"). Read the Phase buttons and How often, then press Cancel.',
    'Press the + at the right of the Pre-workout bar. Type "Hip Opener" as the name and press Save.',
    'Look at the Pre-workout section and its bar.',
  ],
  expected: [
    'The stretch form opens although the Post-workout bar is closed (the section does not open by itself). Static is the highlighted Phase button and How often reads Every day; Cancel closes the form and Post-workout is still closed.',
    'The form opens with Dynamic highlighted.',
    'The form closes. Hip Opener shows in the Pre-workout section, in a Standing group, and the bar\'s number went from 2 to 3. The section stayed open.',
    'Hip Opener also shows in Pre-workout on the other days (How often was Every day).',
  ],
};

export default scenario;
