import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-452', feature: 'program-stretches', title: 'Remove a stretch from Program with the form’s Delete, then Undo it; it stays after a reload', persona: 'recipe-collector', brief: 'stretches-in-program-tab',
  steps: [
    'On a desktop-width window open the Program tab, Day 1. Tap + Add stretch under Post-workout, type the name Hip Opener and tap Save.',
    'On the Hip Opener row tap Edit, tap Delete, then tap Tap again to delete.',
    'Look at the Stretches section, then tap Undo in the notice.',
    'Reload the page and open the Program tab, Day 1.',
  ],
  expected: [
    'Hip Opener is listed under Post-workout.',
    'The form closes and the Hip Opener row is gone.',
    'A notice in the Stretches section reads Removed with Hip Opener in it, with Undo and Dismiss buttons. After Undo the Hip Opener row is back under Post-workout.',
    'Hip Opener is still listed under Post-workout.',
  ],
};

export default scenario;
