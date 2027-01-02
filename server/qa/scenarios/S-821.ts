import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-821', feature: 'AI assistant', title: 'An estimate stays marked after you run out, and price history lists it without counting it', persona: 'grocery-shopper', brief: 'assistant-price-estimates',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Kalamata olives" with no price, press "Add", then "Done". Press "Shopping" and tick it.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, ask "I just ticked 1 item at Corner shop and the total was 4.00. Fill in the missing price.", and press "Save prices" on the card.',
    'Close the assistant, press "Inventory" and untick "Have Kalamata olives" (you ran out). Press "Bought" and read the olives row.',
    'Press "Inventory", read the Last: line under Kalamata olives and tap it.',
  ],
  expected: [
    'Step 4: Kalamata olives is still on Bought, reading "$4.00 paid" with "est." after it.',
    'Step 5: the line starts "Last: estimate only at Corner shop". The history sheet shows "No prices saved" as the average, lists $4.00 with "est." and no "Cheapest", and its note includes "Estimated prices are listed but not counted."',
  ],
};

export default scenario;
