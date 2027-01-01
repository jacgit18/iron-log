import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-654', feature: 'Machine max weight', title: 'A max that is not allowed is refused', persona: 'heavy-logger', brief: 'machine-max-weight', edge: true,
  steps: [
    'Sign in as Heavy logger, open the Board on Day 2 and press Log on Kneeling Cable Ab Crunch. Press "Exercise setup" and in "Machine max (lb)" type abc.',
    'Set 1: type 100 as the weight and 8 as the reps, then press Save set.',
    'Try 0, -5, 2001 and 100.3 in the box, one after the other.',
    'Close the sheet without saving. Open Settings, Your exercises, Edit on the same exercise, type abc in Machine max (lb) and press Save.',
  ],
  expected: [
    'Step 1: a red line under the box reads "Enter a max above 0, up to 2000, in 0.5 steps."',
    'Step 2: the sheet stays open, nothing is saved, and the same sentence shows above the buttons.',
    'Step 3: each of 0, -5, 2001 and 100.3 shows the same sentence.',
    'Step 4: the Edit sheet stays open with the sentence, and the card has no "At max" badge afterwards.',
  ],
};

export default scenario;
