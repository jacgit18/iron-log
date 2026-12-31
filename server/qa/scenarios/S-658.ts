import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-658', feature: 'Machine max weight', title: 'The Stalled line is replaced by the At max line when the stalled weight is the max', persona: 'assistant-tester', brief: 'machine-max-weight', edge: true,
  steps: [
    'Sign in as Assistant tester and find the Leg extension card on the Board (the app calls it stalled: 100 lb for three weeks). Read the line under it.',
    'Open Settings, Your exercises, press Edit on Leg extension ISO hold, type 100 in "Machine max (lb)" and save.',
    'Go back to the Board and read the same card.',
  ],
  expected: [
    'Step 1: the card shows "Stalled since" followed by a date and "no gain in 3 weeks. Check sleep and recovery before pushing harder".',
    'Step 3: the Stalled line is gone, the card shows "At max" and one line that starts "At your machine max (100 lb).". If the card shows "Back off" instead, that is expected too: Back off wins over At max.',
  ],
};

export default scenario;
