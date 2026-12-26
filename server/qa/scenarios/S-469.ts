import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-469', feature: 'Merged Board', title: 'Add stretch at the end of a section opens the form with that section\'s phase', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board, Workout on a desktop-width window. At the end of the Day 2 (Monday) Post-workout section press Add stretch.',
    'Read the form, type "Hip Opener" as the name and press Save.',
    'At the end of the Pre-workout section press Add stretch, type "Neck Roll" as the name and press Save.',
  ],
  expected: [
    'The form is titled "New stretch"; in Phase the Static button is pressed (Dynamic is not) and How often reads Every day.',
    'Hip Opener is in Monday\'s Post-workout section, in a Standing group, with no tick box.',
    'The Pre-workout form has Dynamic pressed, and Neck Roll is in Monday\'s Pre-workout section, in a Standing group. Both stretches show on the other days too (How often was Every day).',
  ],
};

export default scenario;
