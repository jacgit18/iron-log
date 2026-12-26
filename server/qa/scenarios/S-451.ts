import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-451', feature: 'program-stretches', title: 'Edit a stretch from Program, move it to Post-workout and back, and reorder it; the Stretches board follows', persona: 'recipe-collector', brief: 'stretches-in-program-tab',
  steps: [
    'On a desktop-width window open the Program tab, Day 1. Tap + Add stretch under Pre-workout, type the name Hip Opener and tap Save.',
    'On the Hip Opener row tap Edit. Look at the form, then tap Cancel.',
    'Tap Move to post-workout on the Hip Opener row. Then open Board, Stretches and look at Sunday. Return to the Program tab.',
    'Look at the Hip Opener row under Post-workout. If another stretch sits in its group above it, tap Move Hip Opener up, then Move Hip Opener down. Note which of the two buttons is greyed out.',
    'Tap Move to pre-workout on the Hip Opener row.',
  ],
  expected: [
    'Hip Opener is listed under Pre-workout.',
    'The form is headed Edit stretch and shows Hip Opener, with Dynamic pressed in Phase. Cancel closes it and nothing changes.',
    'Hip Opener leaves Pre-workout and is listed under Post-workout, and the row’s button now reads Move to pre-workout. Keyboard focus stays on that button. On the Stretches board Hip Opener is under Post-workout on Sunday.',
    'The row swaps place with its neighbour on each tap. Move Hip Opener down is greyed out when it is the last of its group, and Move Hip Opener up is greyed out when it is the first. It never jumps into another group or phase.',
    'Hip Opener is back under Pre-workout.',
  ],
};

export default scenario;
