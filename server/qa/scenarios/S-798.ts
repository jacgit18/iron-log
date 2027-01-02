import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-798', feature: 'AI assistant', title: 'Saving your daily targets keeps My kitchen', persona: 'diet-on-target', brief: 'assistant-my-kitchen',
  steps: [
    'Open Settings, press App, find "My kitchen" and make it hold one appliance, Oven, with the mode "Bake" on.',
    'Open Daily, then Nutrition, press "Manage", and under "Daily targets" press "Edit target". Raise "Calories" by 10 and press "Save target", then press "Edit target" again, put the old number back and press "Save target".',
    'Reload the page, then open Settings, App, "My kitchen". Afterwards remove the appliance.',
  ],
  expected: [
    'Step 3: Oven is still listed with "Bake" on.',
  ],
};

export default scenario;
