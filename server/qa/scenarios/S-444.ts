import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-444', feature: 'stretch-phase', title: 'A new stretch starts as Dynamic under Pre-workout; set to Static it moves to Post-workout and stays after a reload', persona: 'recipe-collector', brief: 'stretch-phase-field',
  steps: [
    'Open Board, Stretches on a desktop-width window and tap + New stretch.',
    'Look at the Phase field in the form, after Group and above How often. Type the name Hip Opener, leave Phase alone and tap Save.',
    'On Monday find Hip Opener. Tap its name (Edit Hip Opener), tap Static in the Phase field and tap Save.',
    'Reload the page, open Board, Stretches again and look at Monday. Tap Edit Hip Opener and look at the Phase field.',
  ],
  expected: [
    'The form has a Phase field with two buttons, Dynamic and Static, and Dynamic is the one pressed.',
    'Hip Opener is listed on Monday under Pre-workout, with the Arm Circles Warm-up card above it.',
    'Hip Opener has left Pre-workout and is listed under Post-workout on Monday.',
    'After the reload Hip Opener is still under Post-workout, and the form reopens with Static pressed.',
  ],
};

export default scenario;
