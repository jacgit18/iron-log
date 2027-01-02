import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-791', feature: 'AI assistant', title: 'My kitchen: editing and removing an appliance stays after a reload, and clearing everything leaves the panel empty', persona: 'lifetime', brief: 'assistant-my-kitchen',
  steps: [
    'Open Settings, press App and find "My kitchen". Make it hold exactly two appliances, Air fryer oven (modes "Air Fry" and "Bake") and Microwave (mode "Reheat"), with the note: sheet pan.',
    'Rename Air fryer oven to Countertop oven, press "Bake" to turn it off and press "Broil" to turn it on.',
    'On the Microwave block press "Remove appliance". Reload the page and go back to the panel.',
    'Press "Remove appliance" on Countertop oven, clear "Anything else (optional)", press Enter, and reload again.',
  ],
  expected: [
    'Step 3: only Countertop oven is listed, with "Air Fry" and "Broil" on and "Bake" off; the note still reads "sheet pan".',
    'Step 4: no appliance is listed, "Anything else (optional)" is empty and "Add appliance" can be pressed.',
  ],
};

export default scenario;
