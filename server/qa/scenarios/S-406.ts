import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-406', feature: 'To-do goals', title: 'A goal whose exercise has progression steps shows its current step; an exercise without steps shows none', persona: 'new-user', brief: 'todo-goals',
  steps: [
    'Open Settings, then Your exercises, and press + New exercise. Name it "QA pistol squat", open Progression steps (optional), type "Box pistol" in Step 1 name and "Assisted pistol" in Step 2 name, and press Save.',
    'Press + New exercise again, name it "QA jump rope", leave the steps closed and press Save.',
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add "Learn the pistol squat" and "Learn jump rope" (type the title, press Enter).',
    'Press Edit on "Learn the pistol squat", type "QA pistol" in the Exercise (optional) field, pick "QA pistol squat" from the list and press Save.',
    'Press Edit on "Learn jump rope", pick "QA jump rope" in the same way and press Save.',
    'Look at both goals, then reload the page and open Progress, then To-do goals again.',
  ],
  expected: [
    '"Learn the pistol squat" shows the exercise chip "QA pistol squat" and a read-only line "Step 1 of 2 · Box pistol", with no Back or Next buttons on it.',
    '"Learn jump rope" shows its exercise chip and no step line.',
    'After the reload the step line is still there (it is read from the exercise, not stored on the goal).',
  ],
};

export default scenario;
