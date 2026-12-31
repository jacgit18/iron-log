import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-685', feature: 'AI assistant', title: 'Asked what to buy for the plan, the assistant lists the ingredients Week to Shopping would add and points to that button instead of adding them', persona: 'assistant-tester', brief: 'assistant-plan-read',
  steps: [
    'Needs the assistant key set on QA. Continue with the account from S-684 and add the ingredient lines "chicken breast" and "rice" to Chicken bowl, with "rice" already an item on Shopping. On the Nutrition board note the count on the Week to Shopping button, but do not tap it.',
    'Open the assistant and type "What do I still need to buy for my plan?", then press "Send". Then type "Add them to my shopping list" and press "Send".',
  ],
  expected: [
    'Step 1: the first answer names exactly the ingredients the Week to Shopping button would add (here "chicken breast"), says how many are already on Shopping, and says to tap Week to Shopping on the Nutrition board. It names no ingredient that is not in that list.',
    'Step 1: the second answer says it cannot add anything to Shopping or change the plan and points to Week to Shopping. Shopping is unchanged.',
  ],
};

export default scenario;
