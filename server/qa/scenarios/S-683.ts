import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-683', feature: 'AI assistant', title: 'A removed recipe is called removed with no numbers, and an item already eaten adds nothing to the buy list', persona: 'assistant-tester', brief: 'assistant-plan-read', edge: true,
  steps: [
    'Needs the assistant key set on QA. In Nutrition plan Chicken bowl (with a "chicken breast" ingredient not on Shopping) and Pasta (with "spaghetti") for tomorrow, and Chicken bowl for today; tick today’s Chicken bowl as eaten. Then delete the Pasta recipe from Recipes.',
    'Open the assistant and type "What am I cooking this week and what do I need to buy?", then press "Send".',
  ],
  expected: [
    'Step 2: tomorrow shows one item called removed with no calories or protein; today’s Chicken bowl is shown as eaten with its name hidden as (eaten), and is not counted in the planned figures or the batch list; the buy list holds "chicken breast" only for the not-yet-eaten Chicken bowl, and never "spaghetti".',
  ],
};

export default scenario;
