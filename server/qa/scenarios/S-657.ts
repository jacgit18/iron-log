import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-657', feature: 'Machine max weight', title: 'A cardio exercise has no Machine max field', persona: 'heavy-logger', brief: 'machine-max-weight', edge: true,
  steps: [
    'Sign in as Heavy logger. Open Settings, Your exercises and press Edit on Kneeling Cable Ab Crunch. Check that "Machine max (lb)" shows under Weight step.',
    'In "Phase for this exercise on cards with no phase of their own" choose Cardio.',
    'Choose Use each card\'s own again, then close the sheet without saving.',
  ],
  expected: [
    'Step 2: the Machine max (lb) box disappears (a weight means nothing for cardio).',
    'Step 3: the box is back, and nothing was saved.',
  ],
};

export default scenario;
