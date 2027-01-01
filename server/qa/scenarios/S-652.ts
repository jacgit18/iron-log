import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-652', feature: 'Machine max weight', title: 'A weight above the max is saved without raising the max', persona: 'heavy-logger', brief: 'machine-max-weight', edge: true,
  steps: [
    'Sign in as Heavy logger, open the Board on Day 2 and press Log on Kneeling Cable Ab Crunch.',
    'Press "Exercise setup" and type 90 in "Machine max (lb)". Set 1: type 100 as the weight and 8 as the reps. Do not press Raise max.',
    'Press Save set. Open the card\'s Log button again.',
  ],
  expected: [
    'Step 2: the note "Above your machine max (90 lb). It still saves." shows.',
    'Step 3: the sheet closes and the log is saved (it shows under Last on the card). The reopened sheet shows Machine max (lb) 90 and the card shows "At max" (the logged 100 lb is above the max). No past log is changed.',
  ],
};

export default scenario;
