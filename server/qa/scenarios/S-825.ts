import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-825', feature: 'AI assistant', title: 'Asked about receipts, the assistant says matched items are replaced and the others keep the estimate', persona: 'grocery-shopper', brief: 'assistant-price-estimates',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the assistant, tick the box about Anthropic if it is not ticked, and ask "If I scan my grocery receipt later, what happens to estimated prices?"',
  ],
  expected: [
    'Step 1: the answer says a scanned receipt replaces the estimate on the items it matches, items it does not match keep the estimate, and typing a price on an item replaces it too. It does not say it saved anything.',
  ],
};

export default scenario;
