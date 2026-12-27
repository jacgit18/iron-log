import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-472', feature: 'Merged Board', title: 'Delete a stretch from the Board and undo it from the notice under the week card', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'Open Board, Workout on a desktop-width window. In Day 2 (Monday) Post-workout press the name Hamstring stretch, then press Delete and press Tap again to delete.',
    'Look under the week card, then press Undo.',
  ],
  expected: [
    'Hamstring stretch is gone from the Post-workout section of every day, and a notice reading "Removed Hamstring stretch." with Undo and Dismiss shows under the week card.',
    'Hamstring stretch is back in its Legs group.',
  ],
};

export default scenario;
