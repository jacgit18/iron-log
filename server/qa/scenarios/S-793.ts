import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-793', feature: 'AI assistant', title: 'My kitchen: an appliance left without a name is not saved', persona: 'lifetime', brief: 'assistant-my-kitchen', edge: true,
  steps: [
    'Open Settings, press App and find "My kitchen". Remove any appliance already listed and clear "Anything else (optional)".',
    'Press "Add appliance", press the mode button "Bake" and leave the name empty.',
    'Reload the page and go back to the panel.',
  ],
  expected: [
    'Step 2: the empty Appliance name field reads "Name it to save it".',
    'Step 3: no appliance is listed.',
  ],
};

export default scenario;
