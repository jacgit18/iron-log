import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-684', feature: 'AI assistant', title: 'Asked what it is cooking this week and how much to batch cook, the assistant quotes the Nutrition board’s planned calories and protein and each recipe’s total portions', persona: 'assistant-tester', brief: 'assistant-plan-read',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. The account starts with no food data: in Nutrition save two recipes with calories and protein (for example Chicken bowl and Pasta), plan Chicken bowl on three days this week at 1, 1 and 2 portions and Pasta on one day, marking each as planned, and tick nothing eaten. Write down each day’s planned calories and protein shown on the board.',
    'Open the Daily tab, press the round assistant button ("Open the assistant"). In the starter list press "What am I cooking this week?". Wait for the answer. Then type "How much of the Chicken bowl do I need to batch cook?" in "Your question" and press "Send".',
    'Read the answers and the small "Read" line under them.',
  ],
  expected: [
    'Step 3: the first answer lists each planned day with its items and the day’s planned calories and protein, and each figure equals the one on the Nutrition board. The second answer says Chicken bowl is 4 portions on 3 days. It does not add, round or estimate a figure itself.',
    'Step 3: the "Read" line shows "your meal plan". Nothing was changed: the plan on the Nutrition board is the same as before.',
  ],
};

export default scenario;
