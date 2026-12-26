import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-471', feature: 'Merged Board', title: 'A rest day column still shows its stretches', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'Open Board, Workout on a desktop-width window. On Day 7 (Saturday) tick Rest. If a question about workouts that no longer fit appears, press OK.',
    'Read Day 7 from top to bottom, then read the days beside it.',
  ],
  expected: [
    'Day 7 reads "Rest day" and has no workout cards, but still shows a Pre-workout and a Post-workout section for Saturday. Pre-workout says "Nothing pre-workout on Saturday" (no Every day stretch is set for Saturday) above the Occasional Lunge Reach group.',
    'The week card and the other days still show their workouts and their own stretches.',
  ],
};

export default scenario;
