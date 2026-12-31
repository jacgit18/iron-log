import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-649', feature: 'Machine max weight', title: 'Set a machine max in the Edit sheet and the suggestion stops at it', persona: 'heavy-logger', brief: 'machine-max-weight',
  steps: [
    'Sign in as Heavy logger. Open Settings, Your exercises and press Edit on Kneeling Cable Ab Crunch (logged twice in a row at 100 lb, every set done). Under Weight step, find the "Machine max (lb)" box (it shows "No limit").',
    'Type 102.5 in Machine max (lb) and save. Go to the Board (Day 2) and find the Kneeling Cable Ab Crunch card.',
    'Reload the page, open Settings, Your exercises and Edit on the same exercise.',
  ],
  expected: [
    'Step 1: the note under the box reads "The heaviest weight this machine goes to. Weight suggestions stop here. Leave empty if there is no limit."',
    'Step 2: the card\'s green badge reads "↑ 102.5 lb suggested, up to your max", not 105 (the usual 5 lb step would overshoot). There is no "At max" badge yet.',
    'Step 3: Machine max (lb) still shows 102.5.',
  ],
};

export default scenario;
