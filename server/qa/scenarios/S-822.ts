import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-822', feature: 'AI assistant', title: 'Typing a price on an estimated item removes the est. mark, also when you type the same amount', persona: 'grocery-shopper', brief: 'assistant-price-estimates', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Kalamata olives" with no price, press "Add", then "Done". Press "Shopping" and tick it.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, ask "I just ticked 1 item at Corner shop and the total was 4.00. Fill in the missing price.", and press "Save prices" on the card.',
    'Close the assistant, press "Bought" and, if the row is closed, tap the Kalamata olives name. Click into "Price each of Kalamata olives, dollars" and press Enter without typing.',
    'In the same box delete the last digit, type it again so it reads 4.00, and press Enter.',
  ],
  expected: [
    'Step 4: the row still shows $4.00 with "est." after it.',
    'Step 5: the row shows $4.00 with no "est.".',
  ],
};

export default scenario;
