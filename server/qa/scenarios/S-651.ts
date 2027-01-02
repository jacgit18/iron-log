import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-651', feature: 'Machine max weight', title: 'Logging above the max warns, Raise max sets it, and the log still saves', persona: 'heavy-logger', brief: 'machine-max-weight',
  steps: [
    'Sign in as Heavy logger, open the Board on Day 2 and press Log on Kneeling Cable Ab Crunch.',
    'Press "Exercise setup" and type 90 in "Machine max (lb)". Set 1: type 100 as the weight and 8 as the reps.',
    'Press "Raise max to 100 lb".',
    'Untick "Check off the card" and press Save set. Then open Settings, Your exercises and Edit on the same exercise.',
  ],
  expected: [
    'Step 2: a note under the sets reads "Above your machine max (90 lb). It still saves." with a "Raise max to 100 lb" button.',
    'Step 3: Machine max (lb) now shows 100 and the note is gone.',
    'Step 4: the log saves (the sheet closes, with no refusal), the card shows "At max", and the Edit sheet shows Machine max (lb) 100.',
  ],
};

export default scenario;
