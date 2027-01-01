import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-701', feature: 'AI assistant', title: 'Asking what the just-ticked groceries cost gets each price, which ones had none, and labelled guesses against the till total', persona: 'assistant-tester', brief: 'assistant-grocery-prices',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. On Daily > Shopping add three items at Aldi, give two of them a price, and tick all three bought.',
    'Open the assistant and ask "I just checked off 3 items at Aldi and the total was 12.00. Which have prices, and what do you think the others cost?".',
  ],
  expected: [
    'Step 1: the three items are under bought.',
    'Step 2: the answer is not a decline; it lists the two priced items with their prices, says one has no price, gives a price for it called a guess, and uses the 12.00 total.',
  ],
};

export default scenario;
