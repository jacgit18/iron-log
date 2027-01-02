import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-653', feature: 'Machine max weight', title: 'Clearing the max brings the suggestion back', persona: 'heavy-logger', brief: 'machine-max-weight',
  steps: [
    'Sign in as Heavy logger. On the Board (Day 2) press Log on Kneeling Cable Ab Crunch, press "Exercise setup", type 100 in "Machine max (lb)", leave the four pre-filled sets at 100 lb with their pre-filled reps, untick "Check off the card" and press Save set. The card shows "At max" and no "↑" badge.',
    'Open Settings, Your exercises, press Edit on Kneeling Cable Ab Crunch, empty the Machine max (lb) box and save.',
    'Go back to the Board and look at the card.',
  ],
  expected: [
    'Step 2: Save closes the sheet with no error (an empty box means no limit).',
    'Step 3: the "At max" badge and the advice line are gone at once, the weight label no longer reads "your machine max", and the green "↑ 105 lb suggested, from 100 lb" badge is back (three full sessions at 100 lb in a row; if the pre-filled reps were below the goal the card reads plain 100 lb, still with no max).',
  ],
};

export default scenario;
