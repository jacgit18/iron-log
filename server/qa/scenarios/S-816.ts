import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-816', feature: 'AI assistant', title: 'Missing grocery prices are drafted to add up to what you paid, and saved as estimates only on Save prices', persona: 'grocery-shopper', brief: 'assistant-price-estimates',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so its wording and the single prices vary. Press Reset on Grocery shopper first (switch to another account to do it), then switch back.',
    'Open the address #/daily/grocery/inventory and press "Edit". In the box at the bottom press "More", type "Corner shop" in "Store (optional)", then add "Halloumi" with price 3.00 and "Kalamata olives", "Rye crackers" and "Plantains" with no price, pressing "Add" after each. Press "Done", press "Shopping" and tick those four.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, type "I just ticked 4 items at Corner shop and the total was 12.61. Fill in the missing prices." in "Your question" and press "Send". Read the card.',
    'Without saving, press "Close the assistant", press "Bought" and read the four rows. Open the assistant again.',
    'Press "Save prices". Read the card, then close the assistant and read the rows and the line above them on "Bought".',
  ],
  expected: [
    'Step 3: a card headed "Estimated prices" says "These are guesses, fitted to the $9.61 left. Nothing is saved until you tap Save prices." It has a price box for each of the three items without a price and none for Halloumi, "These 3" reads $9.61, and under it "With the rest: $12.61, what you paid." Below the card the "Read" line includes "a price draft".',
    'Step 4: the three items still read "Add price", and the card is still there when the assistant is opened again.',
    'Step 5: the card says "Saved 3 as estimates. A receipt replaces the ones it matches." Each of the three rows on Bought shows its price with "est." after it, Halloumi shows $3.00 with no "est.", and the line above the rows reads "4 bought · $12.61".',
  ],
};

export default scenario;
