import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-798', feature: 'AI assistant', title: 'Saving your daily targets keeps My kitchen', persona: 'diet-on-target', brief: 'assistant-my-kitchen',
  steps: [
    'Open Settings, press App, find "My kitchen" and make it hold one appliance, Oven, with the mode "Bake" on.',
    'Open the Nutrition board, open your daily targets, change the calories target by 10 and save, then change it back and save.',
    'Reload the page, then open Settings, App, "My kitchen". Afterwards remove the appliance.',
  ],
  expected: [
    'Step 3: Oven is still listed with "Bake" on.',
  ],
};

export default scenario;
