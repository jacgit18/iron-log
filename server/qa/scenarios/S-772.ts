import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-772', feature: 'Groceries views', title: 'Inventory shows no carry-over note outside Edit, and Help explains it', persona: 'grocery-shopper', brief: 'ui-copy-trim',
  steps: [
    'Open Groceries, then Inventory. Read the line under the title and the row that holds the Sharing groups and Edit buttons.',
    'Press Edit and read that row again. Then press Done.',
    'Press Help at the top of the screen and find "Shopping / Bought / Inventory" under Words and abbreviations.',
  ],
  expected: [
    'The line under the title reads "Everything you usually buy. Tick what you have; the rest is on Shopping." The row with Sharing groups and Edit has no note about ticks carrying into next month.',
    'In Edit the row reads "Add, rename, move or remove what you buy." After Done that line is gone and no other note takes its place.',
    'The Help entry says "What you tick under Inventory stays ticked into next month. Untick an item when you run out, and it shows up under Shopping; the purchase is kept with its date."',
  ],
};

export default scenario;
