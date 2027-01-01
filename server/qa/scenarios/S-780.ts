import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-780', feature: 'AI assistant', title: 'A reheating question gets steps to follow, and each follow-up changes those steps', persona: 'assistant-tester', brief: 'assistant-cooking-help',
  steps: [
    'Needs the assistant key set on QA (ASSISTANT_API_KEY); a real model answers, so wording varies. Open the Progress tab and press the round assistant button ("Open the assistant"). If the box starting "I agree that my questions" is not ticked, tick it.',
    'In the box "Your question" type "How do I reheat a cooked burger patty from the fridge in my air fryer?" and press the arrow button ("Send"). Wait for the answer.',
    'In the same chat type "What if it is frozen?" and send it.',
    'Then type "It is hot inside now but the outside is not crisp. What do I do?" and send it.',
  ],
  expected: [
    'Step 2: the answer is in words, with no "Save to Recipes" button. It gives a temperature in °F, a time range in minutes and how to tell it is done (reheated leftovers: 165°F).',
    'Step 3: the answer says what changes for a frozen patty, such as the time, and does not contradict the first steps without saying why.',
    'Step 4: the answer adds a way to crisp or brown the outside, building on the steps already given. It does not move you to a skillet or the stovetop.',
  ],
};

export default scenario;
