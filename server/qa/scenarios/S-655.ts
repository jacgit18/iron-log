import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-655', feature: 'Machine max weight', title: 'An exercise with progression steps names the next step at its max', persona: 'heavy-logger', brief: 'machine-max-weight', edge: true,
  steps: [
    'Sign in as Heavy logger. Open Settings, Your exercises and press Edit on Kneeling Cable Ab Crunch. Open "Progression steps (optional)" and fill in "Step 1 name" with Kneeling and "Step 2 name" with Standing (leave Step 1 as the current step). In "Machine max (lb)" type 100 and save.',
    'Go to the Board (Day 2) and read the Kneeling Cable Ab Crunch card.',
    'Open Edit again and remove the steps (the Remove step buttons) so none remain, then save and look at the card.',
  ],
  expected: [
    'Step 2: the card shows "At max" and a line that starts "At your machine max (100 lb). Move to the next step (Standing), go for 9 reps a set, or switch to Hypertrophy." There is no "try a harder variation or a new exercise" option.',
    'Step 3: the line goes back to "At your machine max (100 lb). Go for 9 reps a set, switch to Hypertrophy, or try a harder variation or a new exercise." (an exercise with no steps does not offer a next step).',
  ],
};

export default scenario;
