import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-794', feature: 'AI assistant', title: 'My kitchen saved in one browser shows in a second one, and a removal travels back', persona: 'lifetime', brief: 'assistant-my-kitchen', edge: true,
  steps: [
    'Sign in to the same test account in two browsers (or two browser profiles). In the first, open Settings, press App, find "My kitchen" and remove anything already there.',
    'In the first browser add an appliance named Toaster oven with the modes "Toast" and "Bake", and type the note: cast iron skillet, and press Enter. Wait a few seconds.',
    'In the second browser reload the page and open the same panel.',
    'In the second browser press "Remove appliance" and clear "Anything else (optional)" and press Enter. Wait a few seconds, then reload the first browser and open the panel.',
  ],
  expected: [
    'Step 3: Toaster oven is listed with "Toast" and "Bake" on, and "Anything else (optional)" reads "cast iron skillet".',
    'Step 4: the first browser shows no appliance and an empty "Anything else (optional)" field.',
  ],
};

export default scenario;
