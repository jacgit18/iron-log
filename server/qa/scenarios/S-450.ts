import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-450', feature: 'program-stretches', title: 'A stretch added from Program, Pre-workout shows on the Stretches board in Pre-workout and survives a reload', persona: 'recipe-collector', brief: 'stretches-in-program-tab',
  steps: [
    'On a desktop-width window open the Program tab. Day 1 is open. In the Pre-workout part of the Stretches section tap + Add stretch.',
    'Type the name Hip Opener in the Name field (if a list opens, pick Create “Hip Opener” as a new stretch). Leave Phase and How often alone and tap Save.',
    'Open Board, then Stretches, and look at Sunday and Monday.',
    'Reload the page, open the Program tab and look at Pre-workout again.',
  ],
  expected: [
    'The form is headed New stretch and the Phase field has Dynamic pressed (Dynamic is Pre-workout).',
    'Hip Opener is listed under Pre-workout in the Stretches section, and its row says Every day.',
    'Hip Opener is under Pre-workout on both Sunday and Monday on the Stretches board.',
    'After the reload Hip Opener is still under Pre-workout on Program Day 1.',
  ],
};

export default scenario;
