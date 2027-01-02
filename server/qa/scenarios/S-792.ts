import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-792', feature: 'AI assistant', title: 'My kitchen: a seventh appliance cannot be added', persona: 'lifetime', brief: 'assistant-my-kitchen', edge: true,
  steps: [
    'Open Settings, press App and find "My kitchen". Remove any appliance already listed.',
    'Press "Add appliance" and give the new block a name, until six are listed (for example Oven, Stovetop, Microwave, Air fryer, Rice cooker, Slow cooker). Press Enter after each name.',
    'Look at "Add appliance". Reload the page and look again.',
    'Press "Remove appliance" on one of them, then remove the rest.',
  ],
  expected: [
    'Step 3: six appliances are listed and "Add appliance" is disabled, before and after the reload.',
    'Step 4: as soon as five are left, "Add appliance" can be pressed again.',
  ],
};

export default scenario;
