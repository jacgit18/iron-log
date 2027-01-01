import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-702', feature: 'AI assistant', title: 'Asking about grocery prices with nothing ticked bought says so and invents nothing', persona: 'assistant-tester', brief: 'assistant-grocery-prices', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY). Open the address #/daily/grocery/bought and untick anything listed there.',
    'Open the assistant and ask "What did my groceries cost this month?".',
  ],
  expected: [
    'Step 1: the page reads "Nothing bought yet this month. Tick an item on Shopping and it shows up here."',
    'Step 2: the answer says nothing is ticked bought this month and gives no item prices.',
  ],
};

export default scenario;
