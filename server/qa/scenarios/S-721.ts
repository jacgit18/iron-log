import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-721', feature: 'AI assistant', title: 'An appliance with Air Roast and no Air Broil gets answers that use only its own modes', persona: 'assistant-tester', brief: 'assistant-cooking-help', edge: true,
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant"). If the box starting "I agree that my questions" is not ticked, tick it.',
    'In the box "Your question" type "My oven is a French door model with Air Fry and Air Roast and no Air Broil. How should I cook 2 lb of chicken wings?" and press the arrow button ("Send"). Wait for the answer.',
    'In the same chat type "The skin is not crisp enough. What now?" and send it.',
  ],
  expected: [
    'Step 2: the answer uses Air Fry or Air Roast, with a temperature in °F, a time range in minutes, when to flip and 165°F as the inside temperature. It does not tell you to use Air Broil, a skillet or the stovetop.',
    'Step 3: the answer changes the earlier steps to get crisper skin, still using only Air Fry or Air Roast.',
  ],
};

export default scenario;
