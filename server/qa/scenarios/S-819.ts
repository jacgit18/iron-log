import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-819', feature: 'AI assistant', title: 'A total too low for the saved prices gets no price card and says why', persona: 'grocery-shopper', brief: 'assistant-price-estimates', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Halloumi" with price 3.00 and "Kalamata olives" with no price, pressing "Add" after each, then "Done". Press "Shopping" and tick both.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, and ask "I just ticked 2 items at Corner shop and the total was 2.00. Fill in the missing price."',
    'Close the assistant and look at "Bought".',
  ],
  expected: [
    'Step 3: no card headed "Estimated prices" appears. The answer says the total is not enough for the priced item, or that a saved price may be out of date, and gives no guessed price.',
    'Step 4: Kalamata olives still reads "Add price".',
  ],
};

export default scenario;
