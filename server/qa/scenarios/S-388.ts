import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-388', feature: 'Exercise progression steps', title: 'Twelve steps is the most, and a removed step closes the gap', persona: 'superset-builder', brief: 'exercise-progression-steps', edge: true,
  steps: [
    'Settings > Your exercises. Press + New exercise. In Name type "Twelve Progression". Tap the bar "Progression steps (optional)".',
    'Fill step 1 and step 2 with any names (A, B). Press Add step ten times, naming each new step C to L in turn.',
    'Look at the Add step button and at the Down button of step 12 and the Up button of step 1.',
    'Press "Remove step 1". Look at the bar and at the Add step button.',
    'Press Cancel.',
  ],
  expected: [
    'With twelve rows the bar shows "12 steps", Add step is disabled, "Move step 1 up" and "Move step 12 down" are disabled.',
    'After Remove step 1 there are eleven rows, starting with B; the bar shows "11 steps" and Add step is active again.',
    'Cancel closes the form without saving Twelve Progression.',
  ],
};

export default scenario;
