import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-799', feature: 'AI assistant', title: 'Erasing settings removes My kitchen, and replacing from an export brings it back', persona: 'lifetime', brief: 'assistant-my-kitchen',
  steps: [
    'Open Settings, press App, find "My kitchen" and make it hold one appliance, Oven, with the mode "Bake" on, and the note: sheet pan.',
    'In the panel "Sync, backups & data" (titled "Backups & data" when sync is off) open "Save or load a file yourself" and press "Export all data". Keep the file.',
    'In the panel "Erase data" tick only "Settings and 1RMs", press "Erase 1 selected", then "Tap again to erase 1". Look at "My kitchen".',
    'Back in "Save or load a file yourself" press "Import from file" and pick the file. In "Import data" untick every box except "Settings", press "Replace my data", then "Tap again to replace".',
    'Reload the page and look at "My kitchen". Afterwards remove the appliance and clear the note.',
    'Afterwards reset Lifetime in the QA picker.',
  ],
  expected: [
    'Step 3: "My kitchen" has no appliance and an empty "Anything else (optional)" field.',
    'Step 5: Oven is listed again with "Bake" on, and "Anything else (optional)" reads "sheet pan".',
  ],
};

export default scenario;
