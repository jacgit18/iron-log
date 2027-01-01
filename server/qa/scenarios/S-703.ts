import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-703', feature: 'AI assistant', title: 'A till total lower than the saved prices is flagged and nothing is guessed', persona: 'assistant-tester', brief: 'assistant-grocery-prices', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the address #/daily/grocery/inventory. Press "Add an item" (if the list is empty) or "Edit". In the box at the bottom press "More", type "Aldi" in "Store (optional)", then add "milk" with price 3.00, "eggs" with price 4.00 and "bread" with no price, pressing "Add" after each. Press "Done".',
    'Press "Shopping" and tick milk, eggs and bread.',
    'Open the assistant, tick the box about Anthropic if it is not ticked, type "I just checked off 3 items at Aldi and the total was 5.00. What do you think the others cost?" in "Your question" and press "Send".',
  ],
  expected: [
    'Step 1: the three items are listed under Aldi.',
    'Step 2: press "Bought": milk, eggs and bread are there.',
    'Step 3: the answer says the priced items come to $7.00, which is $2.00 over the total, says a saved price is probably out of date, and gives no guessed price for bread. Under it the "Read" line shows "your grocery prices".',
  ],
};

export default scenario;
