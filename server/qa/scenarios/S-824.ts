import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-824', feature: 'AI assistant', title: 'An item priced after the draft is skipped and named on Save, and a reload drops the card', persona: 'grocery-shopper', brief: 'assistant-price-estimates', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory, press "Edit", press "More", type "Corner shop" in "Store (optional)", add "Kalamata olives" and "Rye crackers" with no price, pressing "Add" after each, then "Done". Press "Shopping" and tick both.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, and ask "I just ticked 2 items at Corner shop and the total was 7.00. Fill in the missing prices." Do not save.',
    'Close the assistant, press "Bought", tap the Rye crackers name if its row is closed, type 2.29 in "Price each of Rye crackers, dollars" and press Enter.',
    'Open the assistant, read the card and press "Save prices".',
    'Close the assistant and check the Rye crackers price on Bought. Reload the page and open the assistant.',
  ],
  expected: [
    'Step 5: before saving, the card shows $2.29 for Rye crackers with no box and says "Some lines have changed since this draft, so it no longer adds up to your total. Ask again." After saving it says "Saved 1 as an estimate. A receipt replaces the ones it matches." and "Not saved, priced, unticked or removed since: Rye crackers."',
    'Step 6: Rye crackers shows $2.29 with no "est.", and after the reload there is no card headed "Estimated prices".',
  ],
};

export default scenario;
