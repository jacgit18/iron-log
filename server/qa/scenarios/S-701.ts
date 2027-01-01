import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-701', feature: 'AI assistant', title: 'Asking what the just-ticked groceries cost gets each price, which ones had none, and labelled guesses against the till total', persona: 'assistant-tester', brief: 'assistant-grocery-prices',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the address #/daily/grocery/inventory. Press "Add an item" (if the list is empty) or "Edit". Press "More", type "Aldi" in "Store (optional)", add "apples" with price 3.00, "rice" with price 4.00 and "bananas" with no price, pressing "Add" after each, then "Done". Press "Shopping" and tick all three.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, and ask "I just checked off 3 items at Aldi and the total was 12.00. Which have prices, and what do you think the others cost?".',
  ],
  expected: [
    'Step 1: press "Bought": apples, rice and bananas are there.',
    'Step 2: the answer is not a decline; it gives apples $3.00 and rice $4.00, says bananas has no price, gives a price for bananas called a guess, and says $5.00 of the 12.00 is left after the priced items. The "Read" line shows "your grocery prices".',
  ],
};

export default scenario;
